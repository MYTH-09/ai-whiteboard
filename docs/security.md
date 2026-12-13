# Security model

## Trust boundaries
Browser input is untrusted. Public Supabase key is not a secret; RLS is the boundary. Server secret key bypasses RLS and must remain server-only. Proxy refreshes auth cookies but is not the final authorization boundary. Server routes/actions and sync server independently verify access.

## Threats and controls
| Threat | Control |
|---|---|
| IDOR / guessed board UUID | Ownership checks and RLS |
| Ownership reassignment | Column grants and policy checks |
| Forged WebSocket ticket | Signed short-lived board/user scope, origin and ownership checks |
| AI quota race | Atomic PostgreSQL admission and expiring lease |
| Prompt injection | Treat content as data, structured validation, no secrets in prompt, safe text rendering |
| Oversized requests | Prompt/context/graph bounds |
| Secret leakage | Server-only modules, ignored env, sanitized logs |
| Stale response insertion | Board/page lifecycle checks and explicit insertion |
| Unauthorized thumbnail access | Private bucket and short-lived signed URLs |

Prompt instructions are not a security boundary; validation and isolation remain necessary. Client cancellation does not guarantee provider cancellation or no billing. Summary content is user-submitted, not authoritative evidence.

## Operational boundaries

Avoid logging WebSocket query strings because they contain short-lived tickets. A valid ticket can be replayed during its lifetime subject to the same origin and ownership checks; it is not a single-use nonce. Use TLS for public traffic and keep the internal deletion endpoint private. Periodic checks bound how long an active room can retain outdated ownership information under ordinary operation.

A dashboard signed image URL grants temporary access to anyone who has that URL. Treat it as private until expiry. Summary sends supported page text to Gemini after an explicit request. The current extraction scope and limits are described in the [API reference](api.md#ai-input-and-output).

## M4 permissions

| Effective role | Read metadata | Edit canvas | Generate flowchart or notes | Summarize | Rename, delete, manage members |
|---|---|---|---|---|---|
| Owner | Yes | Yes | Yes | Yes | Yes |
| Editor | Yes | Yes | Yes | Yes | No |
| Viewer | Yes | No | No | Yes | No |
| Unrelated or signed out | No | No | No | No | No |

The matrix is enforced across application endpoints, Storage RLS, and WebSocket admission. AI admission charges the verified requester’s own quota.

[`resolveBoardRole`](../lib/boards/authorization.ts) uses Supabase `auth.getUser()`, an RLS-filtered board read and, for nonowners, a current membership read scoped to the verified user. [`hasBoardPermission`](../lib/boards/permissions.ts) is pure. `requireBoardPermission` denies missing boards and insufficient permissions with the same sanitized not-found response. Authorize each protected operation again when it runs.

`private.is_current_user_board_member(uuid)` is a narrow security-definer helper with an empty search path. It derives identity from `auth.uid()` and only returns a membership boolean for that identity. This breaks the potential policy recursion between board visibility and membership ownership. Authenticated callers have execution permission for policy evaluation. The private schema is outside the public API. `private.prevent_owner_membership()` uses definer privileges so the invariant can see the parent board regardless of the writer's visibility. It is trigger-only. `private.prevent_board_owner_change()` requires no definer privileges.

The helper follows Supabase guidance for breaking recursive RLS policies with a schema-qualified function outside the exposed API schema. [Supabase RLS guidance](https://supabase.com/docs/guides/database/postgres/row-level-security#avoid-recursive-policies)

## M4 Step 2 directory and membership mutations

The [member repository](../lib/board-members/repository.ts) requires `manageMembers` for every operation. It derives the requester from verified auth and passes that identity to roster and lookup RPCs that independently check ownership. The lookup accepts one trimmed, lowercased email, uses exact equality against `auth.users.email`, and treats ambiguous matches like a miss. A per-owner quota limits lookups to 10 per rolling minute and 50 per rolling day, including misses and duplicates. This limits enumeration speed. Authorized owners can still learn whether a specific address matches an account as required for sharing. Multiple owner accounts have separate quotas.

The browser receives the board roster through Server Actions. It never sees the service key or receives a general directory result. Membership mutations use the cookie-authenticated client, so RLS continues to enforce ownership independently. UUIDs and roles are validated at the action and repository boundaries. The Share dialog copies the normal board URL. Existing authorization checks consult current membership after the change. Active sockets are invalidated separately.

## Active WebSocket permissions

A 60-second ticket binds user, board, role, and membership version. Every upgrade compares these claims with current Supabase state. The session key includes the verified user UUID to isolate SDK IDs supplied during the handshake. The room sets tldraw `isReadonly` for viewers and keeps the unused object-write lane read-only. The SDK discards viewer document writes even when a caller sends raw sync messages.

The member update and removal repositories notify the sync server after database success. The private endpoint verifies a separate audience, target member, and current owner, then rechecks permission under the per-board queue. A role/version change forces a fresh session and ticket. Removal sends a terminal forbidden close. Other sessions and the room stay open. Periodic checks every 10 seconds cover out-of-band updates and failed notifications. Under normal scheduling, fallback takes up to roughly 16 seconds, including a 10-second interval and two lookups capped at three seconds each. Queue contention or a prior check still in progress can add delay. Database lookup failures close affected sessions. Writes accepted before invalidation remain saved, and the client reports that disconnected changes may not have reached the server.

AI authorization is checked for each request before admission. Already-admitted provider work may finish after a later permission change. Thumbnail publication rechecks permission atomically with metadata publication. Previously issued signed URLs are bearer links and may remain usable for up to 120 seconds.

## Collaborator identity

Presence identity, name, color and role come from verified ticket and room metadata. The server overwrites these fields on native presence puts and patches before the SDK handles them. Clients can choose their display name through auth metadata but cannot claim another account UUID or role. Presence is room-scoped and never grants document permissions. Full email addresses and auth metadata are excluded from the presence projection. The SDK intercept is pinned to 5.7.0 and has a raw-protocol impersonation regression test.

## M6 engineering review

The review traced verified identity and role checks through HTTP, Supabase RLS, privileged RPCs, WebSocket admission, AI quotas and thumbnail publication. No critical issue was identified. The confirmed high-priority availability finding was a superseded WebSocket remaining open after session handover. The sync server now terminates that transport while leaving the replacement and unrelated sessions active. Unexpected board-action failures log a fixed diagnostic instead of dumping a thrown object.

Current security boundaries and expiry behavior remain in place. Periodic role checks still provide the fallback after out-of-band changes. Existing signed thumbnail URLs can remain valid until expiry, and distinct-session ingress limits are future capacity work. See the [engineering review](learning/M6-engineering-review.md) for scope and findings.

## Secrets, request validation and residual risks

- Public next environment variables include the app origin, publishable Supabase key and browser-reachable socket URL. Keep `SUPABASE_SECRET_KEY`, `SYNC_TICKET_SECRET`, `GEMINI_API_KEY` and optional smoke credentials server-side. Use a private internal sync address and avoid exposing query or authorization headers through proxy logs.
- The server signs tickets with HS256 and verifies issuer, audience, expiration, age, board scope and current membership. A browser origin check supplements authentication. Non-browser clients can set their own Origin header, so signed tickets and the database check are the authorization boundary.
- AI routes enforce bounded request bodies, validate semantic shape and check operation permissions before quota admission. Gemini receives submitted content for the feature used. Strict output validation and plain-text rendering reduce risk but cannot guarantee factual summaries or remove every prompt-injection effect.
- Thumbnail PUT accepts limited PNG/WebP payloads with signature checks. The checked publication transaction uses the latest membership and expected version. Previously signed URLs remain usable until expiration if the object still exists.
- Operational logs use codes and identifiers where useful. AI logs record request ID, operation, model, outcome and duration. They omit prompts, user content and provider response bodies. The M6 logging fix also removes raw unexpected board-action exceptions.

| Residual risk | Current boundary |
|---|---|
| Temporary access after a role change | App writes recheck current permissions. Active sockets depend on notification or periodic recheck. Previously accepted edits remain in the document. |
| Leaked ticket or signed preview URL | Short expiry limits reuse. A ticket still needs current board access and the correct audience. A signed image URL can be used by anyone holding it until it expires. |
| Availability under many distinct sessions | Superseded transports close. Ingress budgets and high-load verification are deferred. |
| Ambiguous Storage operations or out-of-band board deletion | Thumbnail cleanup is best effort. SQLite has periodic orphan reconciliation. |
| Dependency or deployment configuration changes | The M6 audit reported zero known vulnerabilities for that dependency snapshot. Hosted configuration and future advisories require separate checks. |

Sources [server authorization](../lib/boards/authorization.ts), [ticket verification](../lib/canvas-sync/tickets.ts), [request validation](../lib/ai/http.ts), [thumbnail publication](../supabase/migrations/20261213020000_enforce_shared_board_access.sql) and [engineering review](learning/M6-engineering-review.md).
