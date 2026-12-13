# Architecture

```mermaid
flowchart LR
 B[Browser / tldraw] -->|HTTPS| N[Next.js]
 N --> A[Supabase Auth]
 N --> P[PostgreSQL metadata and quotas]
 N --> S[Private thumbnail storage]
 N --> G[Gemini]
 B -->|Board-scoped ticket| N
 B <-->|WebSocket| W[Node sync server]
 W --> P
 W --> D[(SQLite document storage)]
```

## Responsibilities and boundaries
Next.js owns authentication, role-aware dashboard and board metadata, AI endpoints and ticket issuance. The sync server owns authoritative document rooms and durable canvas records. Supabase stores users, board metadata, thumbnails and AI admission state, not duplicate canvas snapshots. Browser session state (camera, selection) differs from shared document state; presence is transient.

## Board open sequence
1. Authenticate via Supabase cookies; server verifies the user and board read permission.
2. Render editor shell and client-only tldraw component.
3. Request a short-lived signed ticket scoped to board and user.
4. WebSocket server validates ticket, origin and current role and version, then joins the board room.
5. Native sync exchanges document updates; SQLite persists authoritative records.
6. Reconnection restores document state; do not equate connection status with durable save unless confirmed.

## AI sequence
```mermaid
sequenceDiagram
 participant U as Browser
 participant N as Next API
 participant P as PostgreSQL
 participant G as Gemini
 U->>N: Board-scoped request
 N->>N: Authenticate, authorize, validate
 N->>P: Atomic admission and lease
 N->>G: Structured generation
 G-->>N: JSON
 N->>N: Zod and semantic validation
 N->>P: Release lease when safe
 N-->>U: Validated result
 U->>U: Preview then explicit insertion
```
Flowchart layout uses Dagre, then native tldraw mapping and bindings. Brainstorm uses measured grid placement. Summary extracts current-page semantic content and returns copyable text. AI generation never directly mutates the document.

## Failure boundaries
Provider errors must not damage canvas state. Failed insertion rolls back; expired leases recover capacity. One sync process per authoritative room is the current deployment constraint. A second independent server using a different SQLite file would split authority. Future horizontal scaling requires a deliberate coordination/storage design.

## Canvas connection and admission

```mermaid
sequenceDiagram
    participant B as Browser
    participant N as Next.js
    participant P as Supabase
    participant W as Sync server
    participant D as SQLite
    B->>N: Open board with session cookie
    N->>P: Verify user and find accessible board
    N-->>B: Editor shell
    B->>N: POST sync-ticket
    N->>P: Verify effective role and membership version
    N-->>B: Signed board ticket
    B->>W: Upgrade at /connect/boardId
    W->>P: Compare ticket claims with current board role and version
    W->>D: Open board room storage if needed
    W-->>B: Native tldraw synchronization
    B->>W: Document edits
    W->>D: Persist shared records
```

[`BoardCanvas`](../components/whiteboard/board-canvas.tsx) loads the client-only SDK boundary. [`useBoardDocument`](../components/whiteboard/use-board-document.ts) constructs the synchronized store and gets a fresh ticket for connection attempts. [`BoardCanvasClient`](../components/whiteboard/board-canvas-client.tsx) owns editor presentation and registers the ready editor for the [assistant](learning/M3-ai-interface.md). The sync server separates room lifetime from persistent files. Closing an idle room frees runtime resources and preserves the database.

## Deletion and derived data

`deleteBoard` delegates to `deleteSyncedBoard` in [lib/canvas-sync/server.ts](../lib/canvas-sync/server.ts). Under a per-board exclusive operation, the sync server closes the room before deleting the owned row, then cleans up SQLite files. The server's Supabase adapter also attempts thumbnail cleanup on normal board deletion. Periodic reconciliation covers orphaned SQLite files, including after out-of-band deletion. Storage object removal is best effort and does not have the same reconciliation loop.

`BoardThumbnail` listens for document changes and renders first-page light/dark exports. `replaceBoardThumbnail` stages files and uses a conditional PostgreSQL version update. `signBoardThumbnails` prepares URLs when the dashboard renders. A failed export, upload, or preview request leaves the authoritative document untouched. See [persistence](learning/M2-persistence.md) for the race analysis.

## Membership management

`EditorHeader` renders the Share dialog alongside its existing controls. [Member Server Actions](../app/%28editor%29/boards/%5BboardId%5D/member-actions.ts) dispatch to the [member repository](../lib/board-members/repository.ts). Server-only roster and email RPCs read the minimum necessary identity data from Supabase Auth. The repository uses the verified user's session for writes and revalidates the affected board after success. The dialog fetches the roster on open and after mutations. It shares no lifecycle state with the editor store or socket.

## Shared board permissions

The application constrains each operation through `requireBoardAccess`. The sync service independently checks Supabase and attaches verified role and identity metadata to each connection. tldraw applies viewer read-only on the server and propagates the mode to the editor. Next.js sends a signed notification after member role changes or removal. The service disconnects only sessions with changed permissions. Panning, zooming, inspection and summary tools remain available to viewers. The same SQLite room persists across admissions and revocation.

```mermaid
sequenceDiagram
    participant O as Owner
    participant A as Next Server Action
    participant P as Supabase
    participant S as Sync server
    participant M as Member session
    O->>A: Change role or remove member
    A->>P: Verify manager and perform RLS mutation
    A->>S: Signed member invalidation
    S->>P: Read current owner and member version
    alt Membership removed
        S-->>M: Terminal forbidden close
    else Role or version changed
        S-->>M: Close affected session
        M->>A: Request fresh sync ticket
        M->>S: Upgrade with current claims
    end
```

## Native collaborator presence

Next.js includes a normalized display name in the board connection ticket. The sync server stamps native presence identity fields from verified session metadata before tldraw processes them. The SDK broadcasts transient `instance_presence` records on the same board socket that carries document diffs. The header groups live presence by user UUID and leaves cursor rendering, current-page selection overlays and viewport following to tldraw. See [M5 presence and collaboration](learning/M5-presence-and-collaboration.md).

## M6 lifecycle hardening

The sync server tracks the current WebSocket by board and verified session. A same-session replacement closes the superseded transport after tldraw hands over the session. Different tabs retain distinct session IDs. Board deletion also bounds its best-effort thumbnail cleanup with a shared deadline for Storage list and delete calls. SQLite remains authoritative, and the existing reconciliation process handles orphaned canvas files. Broader Storage reconciliation remains future work.
