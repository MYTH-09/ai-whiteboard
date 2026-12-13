import { once } from "node:events";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SignJWT } from "jose";
import { TLSyncErrorCloseEventCode } from "@tldraw/sync-core";
import { PageRecordType, getIndexAbove, ZERO_INDEX_KEY } from "tldraw";
import { afterEach, describe, expect, it } from "vitest";
import { WebSocket } from "ws";

import {
  connectAudience,
  deleteAudience,
  signBoardTicket,
  ticketKey,
  verifyBoardTicket,
} from "@/lib/canvas-sync/tickets";
import { createRooms } from "@/sync-server/rooms";
import { createSyncServer } from "@/sync-server/server";

const board = "550e8400-e29b-41d4-a716-446655440000";
const second = "550e8400-e29b-41d4-a716-446655440001";
const owner = "550e8400-e29b-41d4-a716-446655440002";
const outsider = "550e8400-e29b-41d4-a716-446655440003";
const secret = ticketKey("local-test-key-for-canvas-sync-only");
const origin = "http://localhost:3000";
const directories: string[] = [];
const servers: Array<ReturnType<typeof createSyncServer>> = [];

function tempDirectory() {
  const directory = mkdtempSync(join(tmpdir(), "whiteboard-sync-test-"));
  directories.push(directory);
  return directory;
}

afterEach(async () => {
  for (const server of servers.splice(0)) await server.stop();
  for (const directory of directories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

describe("board tickets", () => {
  it("verifies scope, expiry and signature, and separates deletion from connection", async () => {
    const token = await signBoardTicket(secret, connectAudience, owner, board);
    await expect(verifyBoardTicket(secret, connectAudience, token, board)).resolves.toMatchObject({
      sub: owner, boardId: board, role: "owner",
    });
    await expect(verifyBoardTicket(secret, connectAudience, token, second)).rejects.toThrow();
    await expect(verifyBoardTicket(secret, deleteAudience, token, board)).rejects.toThrow();
    const [header, payload, signature] = token.split(".");
    const tampered = `${header}.${payload}.${signature[0] === "a" ? "b" : "a"}${signature.slice(1)}`;
    await expect(verifyBoardTicket(secret, connectAudience, tampered, board)).rejects.toThrow();

    const expired = await new SignJWT({ boardId: board, role: "owner" })
      .setProtectedHeader({ alg: "HS256", typ: "JWT" })
      .setIssuer("ai-whiteboard").setAudience(connectAudience).setSubject(owner)
      .setIssuedAt(Math.floor(Date.now() / 1000) - 59)
      .setExpirationTime(Math.floor(Date.now() / 1000) - 1)
      .sign(secret);
    await expect(verifyBoardTicket(secret, connectAudience, expired, board)).rejects.toMatchObject({
      code: "ERR_JWT_EXPIRED",
    });
  });
});

it("initializes one room for concurrent admissions and restores only its own records from SQLite", async () => {
  const directory = tempDirectory();
  const rooms = createRooms(directory);
  const [first, concurrent] = await Promise.all([
    rooms.exclusive(board, () => rooms.open(board, owner)),
    rooms.exclusive(board, () => rooms.open(board, owner)),
  ]);
  expect(concurrent).toBe(first);
  const page = PageRecordType.create({ name: "Durable page", index: getIndexAbove(ZERO_INDEX_KEY) });
  try {
    await first.updateStore((store) => store.put(page));
  } finally {
    rooms.close(board);
  }

  const restarted = createRooms(directory);
  try {
    expect(restarted.open(board, owner).getCurrentSnapshot().documents)
      .toContainEqual(expect.objectContaining({ state: page }));
    expect(restarted.open(second, owner).getCurrentSnapshot().documents)
      .not.toContainEqual(expect.objectContaining({ state: page }));
  } finally {
    restarted.close(board);
    restarted.close(second);
  }
});

it("checks live ownership and origin before opening a room, then revokes access and removes its database on deletion", async () => {
  const directory = tempDirectory();
  const owners = new Map([[board, owner], [second, outsider]]);
  const running = createSyncServer({
    dataDirectory: directory,
    allowedOrigins: new Set([origin]),
    key: secret,
    recheckMs: 30,
    boards: {
      async owner(id) { return owners.get(id) ?? null; },
      async member() { return null; },
      async deleteOwned(id, user) {
        return owners.get(id) === user && owners.delete(id);
      },
    },
  });
  running.server.listen(0, "127.0.0.1");
  servers.push(running);
  await once(running.server, "listening");
  const address = running.server.address();
  if (!address || typeof address === "string") throw new Error("Missing test listener.");
  const base = `127.0.0.1:${address.port}`;

  function socket(id: string, ticket: string, requestOrigin = origin) {
    const url = new URL(`ws://${base}/connect/${id}`);
    url.search = new URLSearchParams({ ticket, sessionId: "test-session", storeId: "test-store" }).toString();
    return new WebSocket(url, { origin: requestOrigin });
  }
  async function status(client: WebSocket) {
    return new Promise<number | undefined>((resolve, reject) => {
      client.on("error", reject);
      client.once("unexpected-response", (request, response) => {
        response.resume();
        request.destroy();
        resolve(response.statusCode);
      });
    });
  }

  const valid = await signBoardTicket(secret, connectAudience, owner, board);
  const wrongOwner = await signBoardTicket(secret, connectAudience, outsider, board);
  expect(await status(socket(board, wrongOwner))).toBe(404);
  expect(await status(socket(second, valid))).toBe(401);
  expect(await status(socket(board, valid, "http://elsewhere.test"))).toBe(403);
  expect(readdirSync(directory)).toEqual([]);

  const active = socket(board, valid);
  await once(active, "open");
  const closed = once(active, "close");
  const deletion = await signBoardTicket(secret, deleteAudience, owner, board);
  const response = await fetch(`http://${base}/internal/boards/${board}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${deletion}` },
  });
  expect(response.status).toBe(204);
  await closed;
  expect(await status(socket(board, valid))).toBe(404);
  expect(readdirSync(directory)).toEqual([]);

  const otherTicket = await signBoardTicket(secret, connectAudience, outsider, second);
  const otherSocket = socket(second, otherTicket);
  await once(otherSocket, "open");
  const revoked = once(otherSocket, "close");
  owners.delete(second);
  const [code, reason] = await revoked;
  expect(code).toBe(TLSyncErrorCloseEventCode);
  expect(reason.toString()).toBe("NOT_FOUND");
  expect(readdirSync(directory)).toEqual([]);
});

it("stamps native presence within its room, rejects viewer writes and refreshes changed sessions", async () => {
  const directory = tempDirectory();
  const editorVersion = "550e8400-e29b-41d4-a716-446655440004";
  const viewerVersion = "550e8400-e29b-41d4-a716-446655440005";
  const restoredVersion = "550e8400-e29b-41d4-a716-446655440006";
  const { RecordOpType, getTlsyncProtocolVersion } = await import("@tldraw/sync-core") as unknown as {
    RecordOpType: { Put: "put" }; getTlsyncProtocolVersion: () => number;
  };
  const { createTLSchema, createUserId, InstancePresenceRecordType } = await import("tldraw");
  const { collaboratorColor } = await import("@/lib/collaboration/identity");
  let membership: { role: "editor" | "viewer"; accessVersion: string } | null =
    { role: "viewer", accessVersion: viewerVersion };
  const running = createSyncServer({
    dataDirectory: directory, allowedOrigins: new Set([origin]), key: secret, recheckMs: 50,
    boards: {
      async owner() { return owner; },
      async member(_id, user) { return user === outsider ? membership : null; },
      async deleteOwned() { return false; },
    },
  });
  servers.push(running);
  running.server.listen(0, "127.0.0.1");
  await once(running.server, "listening");
  const address = running.server.address();
  if (!address || typeof address === "string") throw new Error("Missing test listener.");
  const base = `127.0.0.1:${address.port}`;
  const { memberAudience } = await import("@/lib/canvas-sync/tickets");
  const updateTicket = await signBoardTicket(secret, memberAudience, owner, board, {
    role: "owner", accessVersion: null, memberId: outsider,
  });
  const notify = (ticket = updateTicket, target = outsider) =>
    fetch(`http://${base}/internal/boards/${board}/members/${target}`, {
      method: "POST", headers: { Authorization: `Bearer ${ticket}` },
    });

  const socket = (ticket: string, boardId = board) => {
    const params = new URLSearchParams({ ticket, sessionId: "same-session", storeId: "same-store" });
    return new WebSocket(`ws://${base}/connect/${boardId}?${params}`, { origin });
  };

  function receive(client: WebSocket, type: string) {
    return new Promise<Record<string, unknown>>((resolve) => {
      const listener = (data: Buffer) => {
        const event = JSON.parse(data.toString());
        const values = event.type === "data" ? event.data : [event];
        const match = values.find((item: { type: string }) => item.type === type);
        if (match) {
          client.off("message", listener);
          resolve(match);
        }
      };
      client.on("message", listener);
    });
  }

  async function connect(ticket: string, readOnly: boolean, boardId = board) {
    const client = socket(ticket, boardId);
    await once(client, "open");
    const ready = receive(client, "connect");
    client.send(JSON.stringify({
      type: "connect", connectRequestId: "authorization-test", lastServerClock: 0,
      protocolVersion: getTlsyncProtocolVersion(), schema: createTLSchema().serialize(),
    }));
    expect(await ready).toMatchObject({ isReadonly: readOnly });
    return client;
  }

  async function rejectUpgrade(ticket: string) {
    const response = await once(socket(ticket), "unexpected-response");
    response[1].resume();
    response[0].destroy();
    expect(response[1].statusCode).toBe(404);
  }

  async function push(client: WebSocket, name: string, clientClock: number) {
    const page = PageRecordType.create({ name, index: getIndexAbove(ZERO_INDEX_KEY) });
    const reply = receive(client, "push_result");
    client.send(JSON.stringify({ type: "push", clientClock, diff: { [page.id]: [RecordOpType.Put, page] } }));
    return { page, result: await reply };
  }

  const ownerTicket = await signBoardTicket(secret, connectAudience, owner, board);
  const firstViewerTicket = await signBoardTicket(secret, connectAudience, outsider, board, { ...membership, name: "Verified Viewer" });
  const ownerSocket = await connect(ownerTicket, false);
  const viewerSocket = await connect(firstViewerTicket, true);
  const otherTicket = await signBoardTicket(secret, connectAudience, owner, second);
  const other = await connect(otherTicket, false, second);
  const otherEvents: string[] = [];
  other.on("message", (data) => otherEvents.push(data.toString()));

  const impersonation = InstancePresenceRecordType.create({
    userId: createUserId(owner), userName: "Fake Owner", color: "#000000",
    currentPageId: PageRecordType.createId("page"), meta: { role: "owner", unwanted: "metadata" },
  });
  const presencePatch = receive(ownerSocket, "patch");
  const viewerAttempt = PageRecordType.create({ name: "Rejected viewer write", index: getIndexAbove(ZERO_INDEX_KEY) });
  const viewerResult = receive(viewerSocket, "push_result");
  viewerSocket.send(JSON.stringify({
    type: "push", clientClock: 1, presence: ["put", impersonation],
    diff: { [viewerAttempt.id]: ["put", viewerAttempt] },
  }));
  expect((await viewerResult).action).toBe("discard");
  const updates = Object.values((await presencePatch).diff as Record<string, unknown>);
  expect(updates).toContainEqual(["put", expect.objectContaining({
    userId: createUserId(outsider), userName: "Verified Viewer", color: collaboratorColor(outsider),
    meta: { role: "viewer" },
  })]);
  expect(otherEvents.join(" ")).not.toContain("Verified Viewer");
  expect((await notify(ownerTicket)).status).toBe(401);
  expect((await notify(updateTicket, owner)).status).toBe(401);
  membership = { role: "editor", accessVersion: editorVersion };
  const upgraded = once(viewerSocket, "close");
  const presenceRemoved = receive(ownerSocket, "patch");
  expect((await notify()).status).toBe(204);
  await upgraded;
  expect(Object.values((await presenceRemoved).diff as Record<string, unknown>)).toContainEqual(["remove"]);
  await rejectUpgrade(firstViewerTicket);

  const editorTicket = await signBoardTicket(secret, connectAudience, outsider, board, membership);
  const editorSocket = await connect(editorTicket, false);
  const broadcast = receive(ownerSocket, "patch");
  const { page, result } = await push(editorSocket, "Accepted editor write", 1);
  expect(result.action).toBe("commit");
  expect(await broadcast).toMatchObject({ diff: { [page.id]: [RecordOpType.Put, page] } });

  membership = { role: "viewer", accessVersion: restoredVersion };
  const downgraded = once(editorSocket, "close");
  await downgraded;
  await rejectUpgrade(editorTicket);
  await rejectUpgrade(firstViewerTicket);
  const restoredTicket = await signBoardTicket(secret, connectAudience, outsider, board, membership);
  const restored = await connect(restoredTicket, true);
  expect((await push(restored, "Rejected downgraded write", 2)).result.action).toBe("discard");

  membership = null;
  const revoked = once(restored, "close");
  expect((await notify()).status).toBe(204);
  const [code, reason] = await revoked;
  expect(code).toBe(TLSyncErrorCloseEventCode);
  expect(reason.toString()).toBe("FORBIDDEN");
  await rejectUpgrade(restoredTicket);
  expect(ownerSocket.readyState).toBe(WebSocket.OPEN);
  await running.stop();
  servers.pop();

  const rooms = createRooms(directory);
  try {
    const documents = rooms.open(board, owner).getCurrentSnapshot().documents;
    expect(documents.every(({ state }) => state.typeName !== "instance_presence")).toBe(true);
    const names = documents.flatMap(({ state }) => state.typeName === "page" && "name" in state ? [state.name] : []);
    expect(names).toContain("Accepted editor write");
    expect(names).not.toContain("Rejected viewer write");
    expect(names).not.toContain("Rejected downgraded write");
  } finally {
    rooms.close(board);
  }
}, 15_000);

it("closes a superseded WebSocket and keeps the replacement and other sessions alive", async () => {
  const running = createSyncServer({
    dataDirectory: tempDirectory(), allowedOrigins: new Set([origin]), key: secret,
    boards: {
      async owner() { return owner; },
      async member() { return null; },
      async deleteOwned() { return false; },
    },
  });
  servers.push(running);
  running.server.listen(0, "127.0.0.1");
  await once(running.server, "listening");
  const address = running.server.address();
  if (!address || typeof address === "string") throw new Error("Missing test listener.");
  const base = `ws://127.0.0.1:${address.port}`;
  const ticket = await signBoardTicket(secret, connectAudience, owner, board);
  async function open(storeId: string) {
    const params = new URLSearchParams({ ticket, sessionId: "same-user-tab", storeId });
    const socket = new WebSocket(`${base}/connect/${board}?${params}`, { origin });
    await once(socket, "open");
    return socket;
  }
  const first = await open("original-store");
  const peer = await open("another-store");
  const firstClosed = once(first, "close");
  const replacement = await open("original-store");
  await firstClosed;
  expect(replacement.readyState).toBe(WebSocket.OPEN);
  expect(peer.readyState).toBe(WebSocket.OPEN);
});
