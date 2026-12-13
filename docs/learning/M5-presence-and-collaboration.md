# M5 Step 1 — Presence and collaborator identities

## Document, session and presence

The document contains shared shapes, bindings and pages. tldraw sends its authoritative document changes to the room and stores them in SQLite. Local session state includes a tab's camera and selection. An `instance_presence` record projects a small portion of that live session to peers. It contains the cursor, selected shape IDs, current page and viewport. The native presence lane is in memory. Presence never becomes a document update, thumbnail input or AI summary input.

```mermaid
flowchart LR
    A[Editor tab] -->|Native document diff| R[TLSocketRoom]
    A -->|Native instance presence| R
    R -->|Document records| D[(SQLite)]
    R -->|Transient presence records| B[Other tabs on this board]
    B --> C[Native cursor, selection and follow]
    B --> H[Unique-user header]
```

## User identity and session identity

Supabase verifies the user UUID when Next.js issues a ticket. The ticket includes one normalized display name. The sync server independently checks the current role and membership version before accepting the connection. A stable tldraw presence identity is `user:<uuid>`. The WebSocket session uses the verified UUID together with the SDK tab and store IDs, so two tabs can represent the same person without overwriting each other's presence records.

We prefer a display name from account metadata. If it is missing or looks like a full email address, we use the email prefix with separators turned into spaces. The deterministic palette has ten colors. Collisions are possible. The user UUID is authoritative, while display names can be chosen by users and need not be unique.

## Cursor synchronization and enforcement

[`useBoardDocument`](../../components/whiteboard/use-board-document.ts) uses the native `getUserPresence` callback. `getDefaultUserPresence` supplies camera, page, cursor and selection. The callback projects the authenticated identity into presence rather than supplying it as a tldraw user store. tldraw can persist user-store records for document attribution. This feature keeps collaborator identity out of that path.

The native room allocates presence record IDs and validates record structure. The installed SDK does not run document record authorizers for presence. In 5.7.0 the room calls `onAfterReceiveMessage` on the assembled event before applying it. The server uses this interception point to replace the client-controlled identity fields for both full records and patches.

```ts
const identity = {
  userId: `user:${session.userId}`,
  userName: session.name,
  color: collaboratorColor(session.userId),
  meta: { role: session.role },
  chatMessage: "",
};
```

The rest of the native presence payload goes through the SDK's validators and default behavior. The document and presence lanes stay separate, so viewers can send cursors and selections while their document writes are rejected. The raw protocol test exercises this boundary. Presence identifies the connected account, with cursor position, selection and viewport still supplied by that account's client.

```mermaid
sequenceDiagram
    participant C as Browser tab
    participant N as Next.js
    participant S as Sync server
    participant R as Other authorized tabs
    C->>N: Request board ticket
    N-->>C: Signed user, role, name and membership version
    C->>S: WebSocket upgrade with ticket
    S->>S: Verify current access
    C->>S: Native presence put or patch
    S->>S: Stamp identity from verified session
    S-->>R: Native presence diff
    R->>R: Render cursor and update unique roster
```

## Roster, display and cleanup

The header projects the native presence records into unique stable user IDs. It adds the local user only while connected, with role derived from the verified page role and the SDK's live read-only mode for members. An equality-checked computed signal compares the projected ID, name, role and color. Cursor movement can update a record without rerendering the header. Native cursor and selection overlays use the current page. The SDK renders the most recent session per user, though the underlying presence records are per tab or device. **Follow** uses tldraw's native viewport and page-follow API. The roster only lists connections that have published presence.

The native SDK allows roughly five seconds of reconnection grace after socket cancellation. A silent network loss can first take up to the default 20-second inactivity timeout to detect, with additional pruning and scheduling time. A reconnect replaces or refreshes presence and an open tab for the same user keeps that user in the roster. Explicit role changes and revocations close affected sessions and remove their old presence. Restart recreates presence from new connections while preserving document records. The browser clears the displayed roster while its own connection is offline.

No presence-specific database queries run for pointer movement. The native socket carries cursor updates at the SDK's sync rate. Name or account changes are picked up on fresh ticket issuance. The room hook behavior depends on the pinned SDK, so rerun the raw protocol regression when upgrading tldraw.

SDK references [useSync](https://tldraw.dev/reference/sync/useSync) and [TLSocketRoom](https://tldraw.dev/reference/sync-core/TLSocketRoom).

## Native synchronization and the M6 handoff

The installed tldraw 5.7.0 `TLSyncClient` applies edits optimistically. It displays a local edit immediately and sends record diffs to the server. The room validates document writes, applies them to authoritative storage and sends acknowledgments and peer patches. The client temporarily reverses speculative edits, applies server results, then reapplies pending local work. This rebase handles overlapping updates without application conflict-resolution code. A visible local edit is not proof the server accepted it.

On reconnect, the SDK provides a last-known server clock. The room returns incremental document changes when it has enough history, or a fresh document hydration when it does not. The client replaces old peer presence and replays surviving speculative document changes from the live store. Closing the tab can lose edits that the server did not receive. A role change can also cause pending writes to be discarded.

The application owns authenticated ticket issuance and renewal, membership and revocation checks, one authoritative room per board, SQLite durability and connection feedback. The SDK owns the transport lifecycle, diff protocol, optimistic rebase and presence replication. M5 feature work is complete. The M6 review added focused lifecycle regression coverage. A wider matrix of overlapping edits, convergence, late join, permission changes during reconnect, restarts, and unrecoverable pending edits remains future verification.

## Work through a two-tab example

1. Alice opens the same board in two tabs. They negotiate separate native sessions under the same verified account. Bob opens it in one tab. Each session can have its own selection and viewport.
2. Alice moves the pointer. The native presence message gets the verified account identity stamped by the server before peers render it. Alice can choose a display name that resembles another person's name. The signed identity and role still refer to her own account.
3. Bob's default cursor display picks the SDK's most recent presence for Alice, while the header deduplicates her records by account. Moving the cursor does not change the header's identity fields.
4. One Alice tab disconnects. The native lifecycle can retain its presence through a short recovery window, while the other tab still represents Alice. If both leave, the entry goes away once presence clears. Reloading the sync process reconstructs the roster from active connections.
5. Alice and Bob can keep editing independently on the same document according to their roles. Closing a tab before its local speculative diff reaches the room can lose that work. Following a user changes the viewing experience without editing the document.

**Read the boundaries together.** The [presence stamping hook](../../sync-server/presence.ts) owns verified display fields, the [identity module](../../lib/collaboration/identity.ts) normalizes and groups them, and the [collaborator control](../../components/whiteboard/collaborator-control.tsx) projects the roster. Indexed account identities and bounded roster updates preserve correctness while high-frequency pointer changes stay in native sync. The [read-only boundary](M4-sharing-and-authorization.md#websocket-authorization-and-read-only) explains why viewers can participate.
