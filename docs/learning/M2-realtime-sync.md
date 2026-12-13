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

## Read a synchronized edit in order

1. HTTP issues the scoped credential. The WebSocket handshake upgrades a connection into a persistent bidirectional channel. In polling each update needs another request, and in long polling a request waits until an update or timeout.
2. The server joins the client to the one room for that board. Editing locally feels immediate because tldraw applies the change before the server replies.
3. The SDK sends record diffs. The room validates them, commits accepted document changes to storage, and responds to the sender and peers.
4. The client reconciles speculative local work with what the room accepted. Two different records can change independently. For two overlapping edits to one record, study the SDK's diff and rebase behavior before predicting the result. CRDTs and operational transformation are general alternatives. The application delegates this behavior to tldraw.
5. A transient disconnect can reconnect with a fresh ticket and a last-known clock. The SDK may send a patch or hydrate the full document depending on available history. A revoked user must first pass a new authorization decision and may never rejoin.

```mermaid
sequenceDiagram
    participant B as Browser
    participant N as Next.js
    participant R as Authoritative room
    participant P as Peer
    B->>N: Request scoped ticket
    B->>R: Upgrade with ticket
    R->>R: Verify live access
    B->>B: Apply optimistic change
    B->>R: Send native diff
    R-->>B: Acknowledge or reconcile
    R-->>P: Apply accepted change
```

The socket cannot join just because JWT verification passed. The admission path compares its claims against current access. It returns the same rejection for a missing membership or mismatched claim. [Sync admission](../../sync-server/server.ts)

```ts
const access = await currentAccess(id, owner, claims.sub);
if (!access || access.role !== claims.role || access.accessVersion !== claims.accessVersion) {
  return reject(socket, 404);
}
```

**Design reasoning.** Native sync understood tldraw's record schema and bindings already. Yjs or an application-defined protocol would require an additional mapping and a larger correctness surface. The trade-off is dependence on a pinned SDK and the room topology it expects. [Canvas decision](../decisions/001-canvas-sync.md) · [SDK rebase walkthrough](M5-presence-and-collaboration.md#native-synchronization-and-the-m6-handoff)
