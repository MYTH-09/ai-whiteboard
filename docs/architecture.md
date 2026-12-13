# Architecture

- [System boundaries](#responsibilities-and-boundaries)
- [Authentication and App Router](#authentication-and-app-router)
- [Board creation](#board-creation)
- [Canvas admission](#canvas-connection-and-admission)
- [Collaborative editing and persistence](#collaborative-editing-and-persistence)
- [Sharing](#membership-management) and [revocation](#shared-board-permissions)
- [AI workflows](#flowchart-generation)
- [Thumbnail publication](#thumbnail-publication)
- [Failure handling and topology](#failure-handling-and-topology)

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
 N -->|Private control requests| W
```

## Responsibilities and boundaries
Next.js owns authentication, role-aware dashboard and board metadata, AI endpoints and ticket issuance. The sync server owns authoritative document rooms and durable canvas records. Supabase stores identities, board metadata, access relationships, thumbnails and AI admission state. SQLite holds the live canvas document. Browser session state (camera, selection) differs from shared document state; presence is transient.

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

## Authentication and App Router

Route groups provide layouts for auth, dashboard and editor without changing URLs. The root layout supplies theme and feedback providers. The protected workspace and board paths get cookie handling through [proxy.ts](../proxy.ts). The proxy refreshes session state and redirects obvious unauthenticated navigation. Server reads use a fresh verified user and RLS-filtered data, keeping access enforcement at the operation boundary. The board page uses `io()` and Suspense so request-specific work can stream behind a skeleton with Cache Components enabled. [Protected board page](../app/%28editor%29/boards/%5BboardId%5D/page.tsx) · [Next config](../next.config.ts)

Client components own prompts, dialogs, native canvas interaction and theme controls. Server Actions receive form input and revalidate affected pages after mutations. HTTP Route Handlers expose the sync ticket, AI generation and thumbnail operations. Privileged keys stay on the server. [API and action contracts](api.md)

```mermaid
sequenceDiagram
    participant B as Browser
    participant N as Next.js
    participant A as Supabase Auth
    B->>N: Submit login form to signIn
    N->>A: Verify password and create session
    A-->>N: Session or authentication error
    N-->>B: Set cookies and redirect to dashboard on success
    B->>N: Request a protected page
    N->>A: Verify or refresh session
    N-->>B: Render authorized data or redirect to login
```

Signup can require email confirmation in Supabase. The confirmation callback exchanges a code using the initiating browser's PKCE verifier and redirects to a fixed app destination. Sign-out clears the local session. [Auth actions](../app/%28auth%29/actions.ts) · [Confirmation route](../app/auth/confirm/route.ts) · [Session proxy](../lib/supabase/proxy.ts)

## Board creation

```mermaid
sequenceDiagram
    participant B as Dashboard
    participant A as createBoardAction
    participant P as PostgreSQL
    B->>A: FormData with title
    A->>A: Validate title and verify account
    A->>P: Insert title and verified owner UUID
    P->>P: Check RLS and assign UUID and timestamps
    P-->>A: New board row
    A-->>B: Revalidate dashboard and return board ID
```

Metadata creation does not preallocate room storage. The first successful socket admission opens the SQLite file. Board access and dashboard discovery use authenticated queries through [the board repository](../lib/boards/repository.ts). The editor page selects the role while the room independently authorizes each connection.

## Collaborative editing and persistence

```mermaid
sequenceDiagram
    participant E as Editor tab
    participant R as TLSocketRoom
    participant D as SQLite
    participant V as Peer tab
    E->>E: Apply optimistic edit to local store
    E->>R: Send native document diff
    R->>R: Check native session write permissions
    alt Accepted edit
        R->>D: Apply changes using SQLiteSyncStorage
        R-->>V: Broadcast document change
        R-->>E: Acknowledge, discard or provide rebase diff
        E->>E: Rebase pending local changes
    else Viewer write
        R-->>E: Reject document mutation
    end
```

The SDK defines diff ordering, native conflict handling, persistence format, hydration, presence and reconnect behavior. The application defines access checks, room routing, file ownership, lifecycle and user-facing feedback. A reconnect asks for a fresh ticket. The SDK can resume from buffered history or hydrate again and replay still-pending changes from the live client store. Reloading an offline tab can lose edits the server never received. The status indicator describes the connection rather than acknowledgment of every edit. [Native sync learning notes](learning/M5-presence-and-collaboration.md)

The room adapter uses WAL and full synchronous mode. Room eviction closes SQLite handles without deleting the file. The room server serializes board admission, permission checks and deletion with a per-board queue. The browser stores preferences and local editor state separately from synchronized document and presence records. [Room storage](../sync-server/rooms.ts) · [Database ownership](database.md)

## Sharing a board

```mermaid
sequenceDiagram
    participant O as Owner
    participant N as Member Server Action
    participant Q as Privileged directory RPC
    participant P as PostgreSQL
    participant E as Member browser
    participant D as Next.js dashboard
    O->>N: Add exact email with editor or viewer role
    N->>N: Verify ownership and validate input
    N->>Q: Resolve email with per-owner quota
    Q-->>N: Unique registered account ID or safe failure
    N->>P: Insert membership through authenticated RLS
    N-->>O: Refresh roster
    E->>D: Open dashboard with session cookie
    D->>P: Query boards with authenticated Supabase client
    P-->>D: Metadata and visible memberships under RLS
    D-->>E: Owned and shared board sections
```

The last interaction is mediated by Next.js and the cookie-backed Supabase client. Copying a board URL creates no authorization token. Changes to existing members follow the separate revocation sequence above.

## Flowchart generation

```mermaid
sequenceDiagram
    participant B as Assistant
    participant N as Flowchart Route Handler
    participant P as PostgreSQL admission
    participant G as Gemini
    participant D as Dagre and tldraw
    B->>N: Submit prompt
    N->>P: Authorize board and acquire requester lease
    N->>G: Request structured semantic graph
    G-->>N: Graph JSON
    N->>N: Validate sizes, node IDs and edge references
    N-->>B: Validated graph
    B->>D: Lay out and preview
    B->>D: Explicitly insert shapes and bindings
```

[`layoutFlowchart`](../lib/flowchart/layout.ts) uses a named multigraph with top-to-bottom ranking. [`mapFlowchartShapes`](../lib/flowchart/tldraw-shapes.ts) turns the layout into native geometries and arrow bindings with fresh IDs. Aligned edges can be straight and turning edges use native elbows. The preview approximates final elbow routes. Dense diagrams can have crossing or shared segments. [Flowchart learning notes](learning/M3-flowchart-generation.md)

## Brainstorming

```mermaid
sequenceDiagram
    participant B as Assistant
    participant N as Brainstorm Route Handler
    participant G as Gemini
    participant C as Native canvas
    B->>N: Submit prompt
    N->>N: Verify role, validate and acquire lease
    N->>G: Request structured ideas
    G-->>N: Title and ideas
    N-->>B: Validated list
    B->>C: Explicitly insert native notes
    C->>C: Measure wrapped handwriting and place grid
```

[`insertBrainstorm`](../lib/brainstorm/insert.ts) uses a native font and a measured three-column grid. Flowcharts and notes share [`insertCanvasShapes`](../lib/canvas/insert-shapes.ts), which checks permissions and shape capacity, sets a history mark, and rolls back a failed insertion. Successful writes sync like ordinary editor changes.

## Summarization

```mermaid
sequenceDiagram
    participant B as Browser canvas
    participant N as Summary Route Handler
    participant G as Gemini
    B->>B: Extract supported text and bound relations from current page
    B->>N: Submit semantic content
    N->>N: Authorize, validate limits and acquire lease
    N->>G: Request summary of supplied data
    G-->>N: Overview, points and action items
    N-->>B: Show validated summary for copy
```

[`extractBoardContent`](../lib/board-content/extract.ts) sends semantic content through the app API. It omits the canvas snapshot, images and presence. The server treats submitted text as untrusted and enforces the limits independently. Gemini can produce inaccuracies, and the application does not cross-check the submitted page against SQLite.

All three features share [`generateForBoard`](../lib/ai/service.ts) and [`requestStructured`](../lib/ai/gemini.ts). The provider returns JSON constrained by its schema, followed by authoritative application validation. Admission charges the verified requester, uses a rolling minute/day quota and a concurrent lease, and gives the provider a configurable deadline. Selected transient provider failures get one retry within the budget. Timed-out work can remain leased until expiry. [AI limits](api.md#ai-input-and-output)

## Thumbnail publication

```mermaid
sequenceDiagram
    participant E as Editable board
    participant N as Thumbnail Route Handler
    participant S as Private Storage
    participant P as PostgreSQL
    E->>N: Get current version
    E->>E: Export first page in light and dark variants
    E->>N: Upload variants with expected version
    N->>S: Stage private object paths
    N->>P: Recheck permission and compare and swap version
    alt Published
        N->>S: Remove obsolete objects when possible
        N-->>E: 204 No Content
    else Conflict
        N->>S: Remove staged objects when possible
        N-->>E: 409 Conflict
    end
```

[`BoardThumbnail`](../components/whiteboard/board-thumbnail.tsx) listens to first-page document record changes rather than cursor movement. The scheduler debounces changes and throttles writes. WebP is preferred, with PNG fallback. Dashboard reads sign authorized objects for 120 seconds. Failed exports or missing images leave a fallback preview. [Storage and schemas](database.md#storage-and-sqlite)

## Failure handling and topology

| Boundary | Implemented behavior | Limitation |
|---|---|---|
| Socket reconnect | Fresh ticket, authorization check on admission, SDK hydration and replacement transport cleanup | No guarantee for unsent edits after closing or refreshing a tab |
| Permission changes | Signed invalidation after committed membership change and periodic fallback | Existing sessions can have a short revocation window |
| AI failure | Bounded validated input/output, sanitized errors, deadline, lease expiry | Provider can finish already-admitted work after timeout or revocation |
| Persistence | One authoritative sync server and one SQLite document database per board | No active-active failover or verified backup/restore drill |
| Deletion | Close room, delete owned row, attempt bounded Storage cleanup and remove SQLite files | Ambiguous failures and out-of-band deletes can leave files, with periodic reconciliation for SQLite only |

A deployment would need a TLS-capable web origin, reachable WSS endpoint, a private internal sync path, matching ticket secrets, a single authoritative sync process per set of boards, and durable disk. This is a topology constraint, with no production deployment claimed. Scaling requires explicit board affinity and ownership to prevent two authoritative rooms writing independently. [Architecture decisions](decisions.md) · [Security and limits](security.md)
