import type { TLRecord } from "tldraw";
import { mkdirSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { NodeSqliteWrapper, SQLiteSyncStorage, TLSocketRoom } from "@tldraw/sync-core";

import type { BoardRole } from "../lib/boards/permissions";
import { boardIdSchema } from "../lib/boards/validation";

export type SessionAccess = { userId: string; name: string; role: BoardRole; accessVersion: string | null };

import { stampPresence } from "./presence";

type RoomEntry = {
  room: TLSocketRoom<TLRecord, SessionAccess>;
  db: DatabaseSync;
  owner: string;
  lastAdmission: number;
};

export function createRooms(directory: string) {
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const rooms = new Map<string, RoomEntry>();
  const queues = new Map<string, Promise<unknown>>();
  const filename = (boardId: string) => join(directory, `${boardIdSchema.parse(boardId)}.sqlite`);

  function exclusive<T>(boardId: string, work: () => T | Promise<T>): Promise<T> {
    const operation = (queues.get(boardId) ?? Promise.resolve()).then(work, work);
    queues.set(boardId, operation);
    const release = () => {
      if (queues.get(boardId) === operation) queues.delete(boardId);
    };
    void operation.then(release, release);
    return operation;
  }

  function close(boardId: string, reason?: "NOT_FOUND" | "FORBIDDEN") {
    const entry = rooms.get(boardId);
    if (!entry) return;
    if (reason) {
      for (const session of entry.room.getSessions()) {
        entry.room.closeSession(session.sessionId, reason);
      }
    }
    entry.room.close();
    entry.db.close();
    rooms.delete(boardId);
  }

  function open(boardId: string, owner: string) {
    let entry = rooms.get(boardId);
    if (entry && entry.owner !== owner) {
      close(boardId, "FORBIDDEN");
      entry = undefined;
    }
    if (!entry) {
      const db = new DatabaseSync(filename(boardId));
      try {
        db.exec("PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL;");
        const storage = new SQLiteSyncStorage<TLRecord>({ sql: new NodeSqliteWrapper(db) });
        const room = new TLSocketRoom<TLRecord, SessionAccess>({
          storage,
          onAfterReceiveMessage: (event) => {
            if (!("message" in event)) throw new Error("Native presence interception unavailable");
            stampPresence(event.message, event.meta);
          },
          log: {
            error: () => console.error(JSON.stringify({
              service: "canvas-sync", event: "room_error", boardId,
            })),
          },
        });
        entry = { room, db, owner, lastAdmission: 0 };
        rooms.set(boardId, entry);
      } catch (error) {
        db.close();
        throw error;
      }
    }
    entry.lastAdmission = Date.now();
    return entry.room;
  }

  function removeFiles(boardId: string) {
    if (rooms.has(boardId)) throw new Error("Close the room before deleting its storage.");
    const path = filename(boardId);
    for (const suffix of ["", "-wal", "-shm", "-journal"]) {
      rmSync(path + suffix, { force: true });
    }
  }

  function storedBoards() {
    return new Set(readdirSync(directory, { withFileTypes: true })
      .filter((file) => file.isFile())
      .map((file) => file.name.match(/^(.+)\.sqlite(?:-wal|-shm|-journal)?$/)?.[1])
      .filter((id): id is string => boardIdSchema.safeParse(id).success));
  }

  return { exclusive, open, close, removeFiles, storedBoards, entries: rooms };
}
