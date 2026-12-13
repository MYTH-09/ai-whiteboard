import { createServer, type IncomingMessage } from "node:http";
import type { Duplex } from "node:stream";
import { WebSocketServer, type WebSocket } from "ws";

import { boardIdSchema } from "../lib/boards/validation";
import { connectAudience, deleteAudience, memberAudience, verifyBoardTicket, type BoardTicketAudience } from "../lib/canvas-sync/tickets";
import { createRooms, type SessionAccess } from "./rooms";

export type BoardDirectory = {
  owner(boardId: string): Promise<string | null>;
  member(boardId: string, userId: string): Promise<Pick<SessionAccess, "role" | "accessVersion"> | null>;
  deleteOwned(boardId: string, owner: string): Promise<boolean>;
};

type Options = {
  dataDirectory: string;
  allowedOrigins: ReadonlySet<string>;
  key: Uint8Array;
  boards: BoardDirectory;
  recheckMs?: number;
  idleMs?: number;
};

const statuses: Record<number, string> = {
  400: "Bad Request", 401: "Unauthorized", 403: "Forbidden",
  404: "Not Found", 503: "Service Unavailable",
};

function reject(socket: Duplex, status: number) {
  socket.end(`HTTP/1.1 ${status} ${statuses[status]}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
}

function logFailure(event: string, boardId?: string) {
  // Driver errors and request objects can contain credentials or request URLs.
  console.error(JSON.stringify({ service: "canvas-sync", event, boardId }));
}

export function createSyncServer({
  dataDirectory, allowedOrigins, key, boards, recheckMs = 10_000, idleMs = 60_000,
}: Options) {
  const rooms = createRooms(dataDirectory);
  const ws = new WebSocketServer({ noServer: true, maxPayload: 1024 * 1024, perMessageDeflate: false });
  const pending = new Set<Duplex>();
  const transports = new Map<string, WebSocket>();
  let stopping = false;
  let rechecking: Promise<void> | undefined;
  let reconciling: Promise<void> | undefined;

  async function checkTicket(audience: BoardTicketAudience, token: string, id: string) {
    try {
      return await verifyBoardTicket(key, audience, token, id);
    } catch {
      return null;
    }
  }

  function cleanup(id: string) {
    try {
      rooms.removeFiles(id);
    } catch {
      logFailure("document_cleanup_failed", id);
    }
  }

  const server = createServer(async (request, response) => {
    response.setHeader("Cache-Control", "no-store");
    if (request.method === "GET" && request.url === "/health") {
      response.writeHead(stopping ? 503 : 200, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ ok: !stopping }));
      return;
    }
    const deletion = request.method === "DELETE" ? request.url?.match(/^\/internal\/boards\/([^/?]+)$/) : undefined;
    const memberChange = request.method === "POST" ? request.url?.match(/^\/internal\/boards\/([^/?]+)\/members\/([^/?]+)$/) : undefined;
    const id = deletion?.[1] || memberChange?.[1];
    const memberId = memberChange?.[2];
    if (!id || !boardIdSchema.safeParse(id).success || (memberId && !boardIdSchema.safeParse(memberId).success)) {
      response.writeHead(404).end();
      return;
    }

    const token = request.headers.authorization?.match(/^Bearer (\S+)$/)?.[1];
    const claims = token && await checkTicket(memberId ? memberAudience : deleteAudience, token, id);
    if (!claims || claims.memberId !== (memberId || undefined)) {
      response.writeHead(401).end();
      return;
    }

    try {
      const status = await rooms.exclusive(id, async () => {
        if (stopping) return 503;
        if (await boards.owner(id) !== claims.sub) return 404;
        if (claims.exp <= Date.now() / 1000) return 401;
        if (memberId) {
          await recheckMember(id, memberId);
          return 204;
        }
        rooms.close(id);
        if (!(await boards.deleteOwned(id, claims.sub))) return 404;
        cleanup(id);
        return 204;
      });
      response.writeHead(status).end();
    } catch {
      logFailure(memberId ? "member_invalidation_failed" : "board_delete_failed", id);
      response.writeHead(503).end();
    }
  });

  async function upgrade(request: IncomingMessage, socket: Duplex, head: Buffer) {
    if (stopping) return reject(socket, 503);
    if (!allowedOrigins.has(request.headers.origin ?? "")) return reject(socket, 403);

    const url = new URL(request.url ?? "/", "http://localhost");
    const id = url.pathname.match(/^\/connect\/([^/]+)$/)?.[1];
    const sessionId = url.searchParams.get("sessionId");
    const storeId = url.searchParams.get("storeId");
    const token = url.searchParams.get("ticket");
    const sessionPart = /^[\w-]{1,128}$/;
    if (!id || !boardIdSchema.safeParse(id).success ||
        !sessionId || !sessionPart.test(sessionId) || !storeId || !sessionPart.test(storeId)) {
      return reject(socket, 400);
    }
    const claims = token && await checkTicket(connectAudience, token, id);
    if (!claims) return reject(socket, 401);

    await rooms.exclusive(id, async () => {
      if (socket.destroyed || stopping) return;
      const owner = await boards.owner(id);
      if (socket.destroyed || stopping) return;
      if (!owner) return reject(socket, 404);
      const access = await currentAccess(id, owner, claims.sub);
      if (!access || access.role !== claims.role || access.accessVersion !== claims.accessVersion) {
        return reject(socket, 404);
      }
      if (socket.destroyed || stopping) return;
      if (claims.exp <= Date.now() / 1000) return reject(socket, 401);
      const room = rooms.open(id, owner);
      ws.handleUpgrade(request, socket, head, (client) => {
        const sessionIdForRoom = `${claims.sub}:${sessionId}:${storeId}`;
        const transportId = `${id}:${sessionIdForRoom}`;
        const previous = transports.get(transportId);
        transports.set(transportId, client);
        client.once("close", () => {
          if (transports.get(transportId) === client) transports.delete(transportId);
        });
        client.on("error", () => logFailure("websocket_error", id));
        try {
          room.handleSocketConnect({
            sessionId: sessionIdForRoom,
            socket: client,
            meta: { userId: claims.sub, name: claims.name ?? "Collaborator", ...access },
            isReadonly: access.role === "viewer",
            objectAccess: "read",
          });
        } catch {
          logFailure("room_connect_failed", id);
          client.terminate();
        } finally {
          // The SDK detaches the old transport on handover. Close it after the
          // room has registered the new one so a late close cannot cancel it.
          previous?.terminate();
        }
      });
    });
  }

  server.on("upgrade", (request, socket, head) => {
    pending.add(socket);
    socket.once("error", () => socket.destroy());
    const deadline = setTimeout(() => socket.destroy(), 10_000);
    deadline.unref();
    void upgrade(request, socket, head)
      .catch(() => {
        logFailure("upgrade_failed");
        if (!socket.destroyed) reject(socket, 503);
      })
      .finally(() => {
        pending.delete(socket);
        clearTimeout(deadline);
      });
  });

  function currentAccess(id: string, owner: string, userId: string) {
    return owner === userId
      ? Promise.resolve({ role: "owner" as const, accessVersion: null })
      : boards.member(id, userId);
  }

  async function recheckMember(id: string, userId: string) {
    const entry = rooms.entries.get(id);
    if (!entry || userId === entry.owner) return;
    const sessions = entry.room.getSessions().filter(({ meta }) => meta.userId === userId);
    if (!sessions.length) return;
    try {
      const access = await boards.member(id, userId);
      for (const { sessionId, meta } of sessions) {
        if (!access) entry.room.closeSession(sessionId, "FORBIDDEN");
        else if (access.role !== meta.role || access.accessVersion !== meta.accessVersion) {
          entry.room.closeSession(sessionId);
        }
      }
    } catch (error) {
      for (const { sessionId } of sessions) entry.room.closeSession(sessionId);
      throw error;
    }
  }

  async function recheckRooms() {
    await Promise.all([...rooms.entries.keys()].map((id) => rooms.exclusive(id, async () => {
      const entry = rooms.entries.get(id);
      if (!entry || stopping) return;
      try {
        const owner = await boards.owner(id);
        if (owner === null) {
          rooms.close(id, "NOT_FOUND");
          cleanup(id);
        } else if (owner !== entry.owner) {
          rooms.close(id, "FORBIDDEN");
        } else if (!entry.room.getNumActiveSessions() && Date.now() - entry.lastAdmission >= idleMs) {
          rooms.close(id);
        } else {
          const users = new Set(entry.room.getSessions().map(({ meta }) => meta.userId));
          await Promise.allSettled([...users].map((userId) => recheckMember(id, userId)))
            .then((results) => {
              if (results.some(({ status }) => status === "rejected")) logFailure("member_recheck_failed", id);
            });
        }
      } catch {
        logFailure("room_authorization_recheck_failed", id);
        rooms.close(id);
      }
    })));
  }

  async function reconcileFiles() {
    for (const id of rooms.storedBoards()) {
      if (stopping) break;
      if (rooms.entries.has(id)) continue;
      await rooms.exclusive(id, async () => {
        if (!rooms.entries.has(id) && await boards.owner(id) === null) cleanup(id);
      }).catch(() => logFailure("orphan_recheck_failed", id));
    }
  }

  const recheckInterval = setInterval(() => {
    if (rechecking) return;
    rechecking = recheckRooms()
      .catch(() => logFailure("room_recheck_failed"))
      .finally(() => { rechecking = undefined; });
  }, recheckMs);
  const cleanupInterval = setInterval(() => {
    if (reconciling) return;
    reconciling = reconcileFiles()
      .catch(() => logFailure("orphan_reconciliation_failed"))
      .finally(() => { reconciling = undefined; });
  }, 60_000);
  recheckInterval.unref();
  cleanupInterval.unref();

  async function stop() {
    stopping = true;
    clearInterval(recheckInterval);
    clearInterval(cleanupInterval);
    for (const socket of pending) socket.destroy();
    const closed = new Promise<void>((resolve, reject) =>
      server.close((error) => error ? reject(error) : resolve()),
    );
    await Promise.all([rechecking, reconciling]);
    for (const id of rooms.entries.keys()) {
      await rooms.exclusive(id, () => rooms.close(id));
    }
    for (const client of ws.clients) client.terminate();
    ws.close();
    await closed;
  }

  return { server, stop };
}
