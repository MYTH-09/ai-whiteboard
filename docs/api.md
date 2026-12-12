# API reference

Board route handlers live under [`app/api/boards/[boardId]/`](../app/api/boards/%5BboardId%5D/). Board requests use Supabase session cookies. Owners, editors and viewers can read board metadata, obtain sync tickets and summarize. Flowchart, brainstorming and thumbnail writes require owner or editor. Owner-only management uses Server Actions. `boardId` is a UUID. Board CRUD uses Server Actions in [dashboard/actions.ts](../app/%28workspace%29/dashboard/actions.ts), including `createBoardAction`, `renameBoardAction`, and `deleteBoardAction`.

| Method and path | Request | Success |
|---|---|---|
| `GET /api/health` | None | 200, `{"status":"ok","service":"ai-whiteboard"}`. Liveness only. |
| `GET /auth/confirm?code=…` | Supabase PKCE code | Redirect to `/dashboard`, or `/login?error=confirmation_failed`. |
| `POST /api/boards/[boardId]/sync-ticket` | No body | 200, `{"ticket":"…"}`. See [sync protocol](learning/M2-realtime-sync.md). |
| `GET /api/boards/[boardId]/thumbnail` | None | 200, `{"version":null}` or a UUID in `version`. |
| `PUT /api/boards/[boardId]/thumbnail` | `x-thumbnail-version` is the known UUID or `none`. Multipart fields `light` and `dark`, same format, PNG or WebP. Also accepts raw PNG/WebP for a single preview. | 204. |
| `DELETE /api/boards/[boardId]/thumbnail` | Same version header, no body | 204. Clears the path and advances the version. |
| `POST /api/boards/[boardId]/ai/flowchart` | `{"prompt":"…"}` | 200, `{"graph":{"title":"…","nodes":[…],"edges":[…]}}`. |
| `POST /api/boards/[boardId]/ai/brainstorm` | `{"prompt":"…"}` | 200, `{"brainstorm":{"title":"…","ideas":["…"]}}`. |
| `POST /api/boards/[boardId]/ai/summarize` | `{"content":{"title":"…","elements":[…],"relationships":[…]}}` | 200, `{"summary":{"overview":"…","keyPoints":["…"],"actionItems":[]}}`. |

The ticket route uses `{error: string}` with 401, 404 or 503. Thumbnail errors have empty bodies. Statuses include 400 for invalid version or image, 401 signed out, 404 inaccessible or invalid board, 409 version conflict, 413 oversized multipart body, 415 unsupported raw MIME type, and 503 on backend failure. Each image is limited to 1 MiB and its signature must match its MIME type. These board responses use `Cache-Control: private, no-store`.

## AI input and output

Flowchart and brainstorming bodies are capped at 32 KiB. Both expect a nonblank prompt of at most 4,000 characters. Flowcharts have 1–30 nodes and 0–60 edges. Each node has `id`, `type`, and `label`. Types are `start`, `process`, `decision`, `input_output`, and `end`. Each edge has `source`, `target`, and optional `label`. Title, ID, node label and edge label limits are 100, 48, 120 and 48 characters respectively. IDs are unique, edge references must resolve, and an identical source/target/label tuple may occur only once. Cycles and separately labeled parallel edges are valid. Brainstorming returns a title up to 100 characters and 3–12 distinct strings of up to 160 characters each.

Summary bodies are capped at 128 KiB. Elements are `{id,type,text}` with type `text`, `note`, `geo`, `frame`, or `arrow`. Relationships are `{source,target,label?}` between element IDs. Limits are 80 elements, 120 relationships, 160 characters for the title, 1,000 per element, 240 per relationship label, and 12,000 total text characters. Some nonblank element text or relationship label is required. Output allows up to 600 characters for the overview, 1–8 key points and 0–8 action items, each up to 220 characters. The endpoint summarizes client-submitted page content. It does not read SQLite.

AI failures use `{"error":{"code":"…","message":"…"}}`. See [http.ts](../lib/ai/http.ts) for the source mapping.

| Status | Codes |
|---|---|
| 400 | `INVALID_INPUT`, `INVALID_BOARD_CONTENT`, `EMPTY_BOARD_CONTENT` |
| 401 / 403 | `UNAUTHENTICATED` / `FORBIDDEN` |
| 413 | `BOARD_CONTENT_TOO_LARGE` |
| 429 | `RATE_LIMITED`, `PROVIDER_RATE_LIMITED` |
| 502 / 504 | `INVALID_RESPONSE` / `TIMEOUT` |
| 503 | `NOT_CONFIGURED`, `QUOTA_EXHAUSTED`, `MODEL_UNAVAILABLE`, `UNAVAILABLE` |

Admission charges the verified requester. Default admission is 5 requests per rolling minute, 30 per rolling day, and 1 concurrent request per user. The default generation deadline is 30 seconds. The server retries only selected transient provider failures once. AI responses carry data and do not insert shapes.

## Internal sync control

The browser obtains a fresh ticket through the board-scoped sync-ticket POST. The WebSocket server checks the current role and membership version on the upgrade. Only privileged Next.js requests with an audience- and member-scoped owner ticket can call `POST /internal/boards/<boardId>/members/<memberId>`. Successful rechecks return 204. Unauthorized or mis-scoped tickets return 401, missing/current-owner mismatches return 404, and service errors return 503.

Thumbnail version reads allow any board role. A write rechecks membership and its version at publication. A viewer or inaccessible board fails the initial check with 404. A concurrent version or permission conflict during publication returns 409. Dashboard signed image URLs last 120 seconds.
