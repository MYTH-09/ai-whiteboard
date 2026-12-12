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
