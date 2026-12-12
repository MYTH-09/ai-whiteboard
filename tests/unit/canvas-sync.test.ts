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
