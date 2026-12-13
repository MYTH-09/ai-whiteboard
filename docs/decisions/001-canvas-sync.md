# Canvas synchronization and persistence

Accepted for M2 Step 2 · 2026-12-12

## Context and problem

M1 uses Supabase Auth and owner-scoped PostgreSQL board rows keyed by UUID. At the time of this decision, board deletion removed the row. M2 adds the canvas and its durable storage together using tldraw, `@tldraw/sync`, and `@tldraw/sync-core`, all pinned to **5.7.0**. Native synchronization gives the editor one write path for both solo editing and collaboration and avoids replacing temporary full-snapshot autosaving later.

## Decision and rationale

Run a separate lightweight Node.js WebSocket server on port **3001**, with one authoritative `TLSocketRoom` per active board UUID. Use a SQLite database file per board on durable disk, with `node:sqlite`'s `DatabaseSync`, `NodeSqliteWrapper`, and `SQLiteSyncStorage`. PostgreSQL remains authoritative for board existence, metadata, and permissions. Use private Supabase Storage for derived WebP or PNG thumbnails, with access mediated by board authorization.

- **Document** · Sync and persist shared records, including pages, shapes, rich text, and bindings, in SQLite.
- **Session** · Keep each editor's camera, selection, and active page local to the client.
- **Presence** · Broadcast transient user and cursor information through the room. Exclude it from durable storage.

```mermaid
flowchart LR
    Browser["Browser · tldraw + useSync"]
    App["Next.js · boards and ticket issuance"]
    Auth["Supabase Auth"]
    PG["PostgreSQL · boards and permissions"]
    Sync["Node WebSocket server · port 3001"]
    Room["TLSocketRoom · one per active board UUID"]
    DB["SQLite · durable document per board"]
    Thumbs["Private Supabase Storage · thumbnails"]

    Browser -->|HTTPS request for board ticket| App
    App -->|Verify session| Auth
    App -->|Check board access| PG
    Browser <-->|WebSocket with board ticket · document and presence| Sync
    Sync -->|Recheck live board access| PG
    Sync --> Room
    Room --> DB
    App -->|Authorized thumbnail access| Thumbs
```

## Authorization and deletion (M2 decision)

Next.js issues a short-lived signed ticket scoped to the authenticated user and board UUID. At every WebSocket upgrade, the sync server verifies the ticket and checks the current board row and owner before opening or joining a room. Fail closed on missing boards or failed checks. Keep tickets out of logs and use WSS for public connections. M2 admits owners only. In M4, authorize editors and viewers explicitly and pass `isReadonly: true` for viewers at the server.

Coordinate board deletion with the sync server. Serialize deletion with room admission, block joins, and close active sockets before removing the PostgreSQL row. Handle out-of-band deletions, including account cascades, by rechecking live rooms and closing those with missing board rows. Reconcile orphaned SQLite files against PostgreSQL after handles are closed. Normal dashboard deletion also attempts to remove thumbnails. The implemented orphan reconciliation scans SQLite files only. A leftover file never grants access.

## API verification and scope

The published 5.7.0 packages expose `useSync` with an async `uri` callback for fresh tickets on reconnect, `TLSocketRoom.handleSocketConnect({ sessionId, socket, isReadonly })`, `TLSocketRoom.close()`, and the SQLite adapter described above. `useSync` appends reserved `sessionId` and `storeId` query parameters. They identify client sessions and carry no authorization. The repo's Node 22.23.1 pin provides `DatabaseSync`, which emits an experimental-feature warning on that runtime. No version incompatibility was found in the package definitions. [Sync 5.7.0](https://www.npmjs.com/package/@tldraw/sync/v/5.7.0), [Sync Core 5.7.0](https://www.npmjs.com/package/@tldraw/sync-core/v/5.7.0), [Node SQLite adapter](https://tldraw.dev/reference/sync-core/NodeSqliteWrapper)

`useSync` requires an asset store even with uploads disabled. Supply a `TLAssetStore` that rejects uploads and override tldraw's default external content and asset handlers for file ingestion and bookmark unfurling. Preserve plain-text paste and keep thumbnail storage separate. [tldraw 5.7.0](https://www.npmjs.com/package/tldraw/v/5.7.0), [tldraw assets](https://tldraw.dev/docs/assets)

## Alternatives and trade-offs

- Full-snapshot autosaving would simplify the first solo editor but introduce a second write path and make concurrent edits vulnerable to whole-document overwrites.
- Yjs or custom conflict resolution would require adapting and maintaining a separate synchronization model. Use tldraw's native protocol.
- M2 uses neither Redis nor Docker. One Node process and local durable SQLite keep operations simple, with a single-host availability limit. Backups, disk capacity, and room lifecycle are operational responsibilities. Scaling requires explicit ownership and routing so two processes never serve the same board concurrently.

This decision moves sync into M2 and defers shared access to M4. Public deployment remains conditional on tldraw licensing approval.

M4 completed member access using the same room and persistence design. See [active WebSocket permissions](../security.md#active-websocket-permissions) for the current ticket, read-only and revocation behavior.

## Consequences and implementation

Restart preserves the document when the SQLite directory is retained. Room affinity, verified backups and recovery are deployment responsibilities. Retrospectively, concurrent native updates against a second snapshot store would create a dual-write reconciliation problem. PostgreSQL remains the source of truth for whether the board exists and who may open it.

[Room and storage factory](../../sync-server/rooms.ts) · [Sync admission](../../sync-server/server.ts) · [Ticket signing](../../lib/canvas-sync/tickets.ts)
