# Interview preparation

## Why separate metadata from documents?
Relational metadata needs ownership queries and RLS; realtime document records need native sync semantics. SQLite is the authoritative document store, avoiding dual-write inconsistency.

## How do you prevent unauthorized WebSocket access?
Authenticate ticket issuance, sign a short-lived board-scoped ticket, verify origin/signature/expiry and current ownership independently on sync server. The current ticket includes the member role and membership version. A signed internal notification and periodic authorization checks close stale sessions.

## Why not generate SVG with Gemini?
Semantic JSON enables validation, deterministic layout and native editable shapes. SVG would be an image-like artifact rather than individually editable bound objects.

## Why Dagre?
Reuse established directed graph layout for bounded diagrams; isolate it behind adapter. Native elbows retain bindings. Dense routing is imperfect; no evidence yet justifies a custom algorithm.

## How does rate limiting avoid races?
Atomic admission in PostgreSQL, rather than independent read and write. Per-user rolling windows and a concurrency lease. Expiry recovers capacity after crash; timeout does not guarantee provider stopped.

## What did live testing reveal?
Gemini rejected complex structured schema with large array bounds. Simplified provider schema while preserving Zod limits; retry succeeded. Mock tests cannot prove provider compatibility.

## How is undo handled?
Insert shapes and bindings as a logical transaction with fresh IDs; rollback on failure. Native editor history groups insertion; sync propagates resulting changes. Do not claim distributed ACID transactions across browser and server.

## What does summarization omit?
Freehand visual meaning, assets, styling and editor state. Current-page text and relationships are submitted by client; server validates but does not independently verify snapshot.

## How would you scale?
Current single sync process is intentional. Multiple replicas need authoritative room routing and durable storage/coordination; avoid claiming existing horizontal scalability. Separate frontend deployment from persistent WebSocket host.

## What would you improve next?
Membership RLS, server-enforced read-only access, active revocation, different-user presence and fault/security tests. Explain trade-offs and measured results rather than claiming production readiness.

## Why have both RLS and column grants?

RLS determines whose rows a user can see or change. Grants determine which operations and columns the role can write. An owner can rename a board without the ability to reassign `owner_id` or forge the thumbnail version. A server secret bypasses user RLS, so its callers must perform ownership checks before privileged operations.

## How do previews avoid stale overwrites?

`replaceBoardThumbnail` writes versioned objects, then compares the expected `thumbnail_version` in the update query. A stale writer gets 409 and its staged objects can be discarded. Both themes share a UUID. Dashboard URLs are short-lived, with a light fallback for legacy previews. SQLite remains the document source if previews fail.

## What does one undo step guarantee?

tldraw groups shape creation and arrow bindings between history marks. Failures roll back to the leading mark. Successful undo affects that editor operation and its resulting document changes propagate to other sessions. It does not provide a distributed transaction across the browser, sync server and preview storage.

## What happens if someone deletes a board with a tab open?

The dashboard asks the sync server to delete under the same per-board queue used for upgrades. It closes active sockets before deleting the owned row. Every new admission rechecks the row. Periodic rechecks catch out-of-band deletions. Files left after cleanup failures cannot authorize a connection.

## Why keep the editor mounted alongside the assistant?

The synchronized store owns the socket and pending editor session. Remounting it to open a sidebar could reconnect and discard local UI state. The panel uses independent React state, and generation results are scoped to their board, page and mode before insertion.
