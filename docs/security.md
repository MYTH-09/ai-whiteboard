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

## Future M4 controls
Role checks on every mutation, read-only sync enforcement server-side, membership changes and active revocation, no broad user directory exposure, member thumbnail access policies. UI hiding alone is insufficient. Test direct API and WebSocket attempts as outsider/viewer/editor/owner.

## Operational boundaries

Avoid logging WebSocket query strings because they contain short-lived tickets. A valid ticket can be replayed during its lifetime subject to the same origin and ownership checks; it is not a single-use nonce. Use TLS for public traffic and keep the internal deletion endpoint private. Periodic checks bound how long an active room can retain outdated ownership information under ordinary operation.

A dashboard signed image URL grants temporary access to anyone who has that URL. Treat it as private until expiry. Summary sends supported page text to Gemini after an explicit request. The current extraction scope and limits are described in the [API reference](api.md#ai-input-and-output).

## M4 Step 1 permissions

| Effective role | Read metadata | Edit canvas | Generate flowchart or notes | Summarize | Rename, delete, manage members |
|---|---|---|---|---|---|
| Owner | Yes | Yes | Yes | Yes | Yes |
| Editor | Yes | Yes | Yes | Yes | No |
| Viewer | Yes | No | No | Yes | No |
| Unrelated or signed out | No | No | No | No | No |

The matrix defines the service permission model. Step 1 activates member metadata visibility and owner membership management through RLS. Shared canvas, dashboard, thumbnail and AI access remain pending. Current AI paths still admit owners only and charge the owner as requester. Step 3 must charge the verified requester for every role.

[`resolveBoardRole`](../lib/boards/authorization.ts) uses Supabase `auth.getUser()`, an RLS-filtered board read and, for nonowners, a current membership read scoped to the verified user. [`hasBoardPermission`](../lib/boards/permissions.ts) is pure. `requireBoardPermission` denies missing boards and insufficient permissions with the same sanitized not-found response. Authorize each protected operation again when it runs.

`private.is_current_user_board_member(uuid)` is a narrow security-definer helper with an empty search path. It derives identity from `auth.uid()` and only returns a membership boolean for that identity. This breaks the potential policy recursion between board visibility and membership ownership. Authenticated callers have execution permission for policy evaluation. The private schema is outside the public API. `private.prevent_owner_membership()` uses definer privileges so the invariant can see the parent board regardless of the writer's visibility. It is trigger-only. `private.prevent_board_owner_change()` requires no definer privileges.

The helper follows Supabase guidance for breaking recursive RLS policies with a schema-qualified function outside the exposed API schema. [Supabase RLS guidance](https://supabase.com/docs/guides/database/postgres/row-level-security#avoid-recursive-policies)

### Step 3 integration checklist

- Keep `renameBoard` and `deleteBoard` owner-only, including owner filters at mutation time. Add shared-board discovery separately from the existing `listBoards` owner query.
- Update `getBoard` callers deliberately. The page at `app/(editor)/boards/[boardId]/page.tsx` needs an explicit read permission check and role-aware UI. Broadening `getBoard` globally could give member access to existing owner-only integrations.
- Change the sync-ticket issuer, `lib/canvas-sync/tickets.ts` claims, and `sync-server/server.ts` admission and live rechecks together. Enforce read-only for viewers at the WebSocket room and revoke access after membership removal or downgrade.
- Update `lib/ai/service.ts` in both its cookie and token paths. Require generation or summary permission by operation and pass the verified requester to `acquireAIRequest`.
- Review `app/api/boards/[boardId]/thumbnail/route.ts`, `signBoardThumbnails`, and the owner predicate in Storage RLS before expanding preview access. Keep privileged writes distinct from member reads, and gate signed dark variants through the authorized primary.

## M4 Step 2 directory and membership mutations

The [member repository](../lib/board-members/repository.ts) requires `manageMembers` for every operation. It derives the requester from verified auth and passes that identity to roster and lookup RPCs that independently check ownership. The lookup accepts one trimmed, lowercased email, uses exact equality against `auth.users.email`, and treats ambiguous matches like a miss. A per-owner quota limits lookups to 10 per rolling minute and 50 per rolling day, including misses and duplicates. This limits enumeration speed. Authorized owners can still learn whether a specific address matches an account as required for sharing. Multiple owner accounts have separate quotas.

The browser receives the board roster through Server Actions. It never sees the service key or receives a general directory result. Membership mutations use the cookie-authenticated client, so RLS continues to enforce ownership independently. UUIDs and roles are validated at the action and repository boundaries. The Share dialog copies the normal board URL. The existing owner-only page, AI, thumbnail, and WebSocket checks remain in effect after membership changes.
