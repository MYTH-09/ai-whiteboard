# M2 — Realtime synchronization

HTTP request/response suits CRUD. WebSocket provides a persistent bidirectional channel for document updates. Native tldraw sync manages its protocol and document conflict behavior; the project does not implement its own CRDT or OT. Do not claim a specific conflict algorithm without inspecting SDK documentation.

## Connection flow
Browser requests a short-lived signed ticket from Next.js. The server authenticates and checks board access. The sync server verifies signature, expiry, board/user scope, origin and the current effective role and access version. A room represents one authoritative board document. Authorized owners, editors and viewers can join the same room. The client can replay pending changes on reconnect while the tab remains open. Reloading before acknowledgment can lose edits.

## Security
A valid ticket proves issuance, not permanent access. Current permissions must be checked separately. Deletion closes room and periodic checks handle out-of-band removal. M4 extends this to active member revocation and read-only access. See [shared permissions](M4-sharing-and-authorization.md). Never trust client-declared role.

## Scaling
One authoritative process and persistent SQLite storage simplify consistency. Running two independent replicas for one board risks divergent state. Future scaling needs room affinity/coordination and durable shared or partitioned storage. A managed Next.js frontend still needs a separate host for the long-running WebSocket process and SQLite volume.

## Practice
Open two tabs, draw in one, observe the other, disconnect/reconnect and restart sync server. Distinguish network connection, synchronization and durable persistence.

## Protocol details

[`signBoardTicket` and `verifyBoardTicket`](../../lib/canvas-sync/tickets.ts) use HS256, issuer `ai-whiteboard`, a 60-second lifetime, `sub` for the user UUID, `boardId` for the board UUID, and verified role plus membership version. Separate audiences scope connection, owner deletion and member invalidation. A browser connects at `/connect/<boardId>?ticket=…`; the SDK adds `sessionId` and `storeId`. They identify the session, while the server validates authority independently.

[`createSyncServer`](../../sync-server/server.ts) admits upgrades and handles private `DELETE /internal/boards/<boardId>` with a deletion ticket. A per-board queue from [`createRooms`](../../sync-server/rooms.ts) serializes admission and deletion. Defaults include role and ownership rechecks every 10 seconds, idle-room eviction after 60 seconds without an active session since last admission, and orphan file reconciliation each minute. Reloading or closing a disconnected tab can lose changes the server never received.
