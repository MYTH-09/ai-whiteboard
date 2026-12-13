# API reference

- [Public routes](#public-routes)
- [HTTP endpoints](#http-endpoints)
- [AI contracts and examples](#ai-input-and-output)
- [Server Actions](#server-actions)
- [WebSocket lifecycle](#websocket-lifecycle)
- [Internal sync control](#internal-sync-control)

## Public routes

| Path | Behavior |
|---|---|
| `/` | Public landing page for guests. The Next.js proxy verifies the existing Supabase session and redirects authenticated users to `/dashboard`. |
| `/login` and `/signup` | Guest authentication forms. Authenticated users are redirected to `/dashboard`. |

The session check runs in the request proxy, so the landing page can render without reading request cookies or fetching private board data. [Landing route](../app/page.tsx) · [Request proxy](../proxy.ts)

## HTTP endpoints

Board route handlers live under [`app/api/boards/[boardId]/`](../app/api/boards/%5BboardId%5D/). Board requests use Supabase session cookies. Owners, editors and viewers can read board metadata, obtain sync tickets and summarize. Flowchart, brainstorming and thumbnail writes require owner or editor. Owner-only management uses Server Actions. `boardId` is a UUID. Board mutations use Server Actions in [dashboard/actions.ts](../app/%28workspace%29/dashboard/actions.ts), including `createBoardAction`, `renameBoardAction`, and `deleteBoardAction`.

| Method and path | Request | Success |
|---|---|---|
| `GET /api/health` | None | 200, `{"status":"ok","service":"ai-whiteboard"}`. Liveness only. |
| `GET /auth/confirm?code=…` | Supabase PKCE code, with verifier from initiating browser session | 307 redirect to `/dashboard`, or `/login?error=confirmation_failed`. |
| `POST /api/boards/[boardId]/sync-ticket` | No body | 200, `{"ticket":"…"}`. See [WebSocket lifecycle](#websocket-lifecycle). |
| `GET /api/boards/[boardId]/thumbnail` | None | 200, `{"version":null}` or a UUID in `version`. |
| `PUT /api/boards/[boardId]/thumbnail` | `x-thumbnail-version` is the known UUID or `none`. Multipart fields `light` and `dark`, same format, PNG or WebP. Also accepts raw PNG/WebP for a single preview. | 204. |
| `DELETE /api/boards/[boardId]/thumbnail` | Same version header, no body | 204. Clears the path and advances the version. |
| `POST /api/boards/[boardId]/ai/flowchart` | `{"prompt":"…"}` | 200, `{"graph":{"title":"…","nodes":[…],"edges":[…]}}`. |
| `POST /api/boards/[boardId]/ai/brainstorm` | `{"prompt":"…"}` | 200, `{"brainstorm":{"title":"…","ideas":["…"]}}`. |
| `POST /api/boards/[boardId]/ai/summarize` | `{"content":{"title":"…","elements":[…],"relationships":[…]}}` | 200, `{"summary":{"overview":"…","keyPoints":["…"],"actionItems":[]}}`. |

The ticket route uses `{error: string}` with 401, 404 or 503. Thumbnail errors have empty bodies. Statuses include 400 for invalid version or image, 401 signed out, 404 inaccessible or invalid board, 409 version conflict, 413 oversized multipart body, 415 unsupported raw MIME type, and 503 on backend failure. Each image is limited to 1 MiB and its signature must match its MIME type. These board responses use `Cache-Control: private, no-store`.

### Implementation and sharing boundaries

| Route | Access | Source |
|---|---|---|
| Health and confirmation | Health is public. Confirmation uses the PKCE flow and accepts no redirect target. | [Health](../app/api/health/route.ts), [confirmation](../app/auth/confirm/route.ts) |
| Sync ticket and thumbnail version | Board `read` | [Ticket](../app/api/boards/%5BboardId%5D/sync-ticket/route.ts), [thumbnail methods](../app/api/boards/%5BboardId%5D/thumbnail/route.ts) |
| Thumbnail PUT and DELETE | Board `editCanvas`, checked again by publication RPC | [Thumbnail methods](../app/api/boards/%5BboardId%5D/thumbnail/route.ts) |
| AI flowchart and brainstorm | Board `generateAI` | [Flowchart](../app/api/boards/%5BboardId%5D/ai/flowchart/route.ts), [brainstorm](../app/api/boards/%5BboardId%5D/ai/brainstorm/route.ts) |
| AI summary | Board `summarize` | [Summary](../app/api/boards/%5BboardId%5D/ai/summarize/route.ts) |

The authenticated browser can read the thumbnail version with `fetch("/api/boards/" + boardId + "/thumbnail")`. Example response `{"version":null}` means there has been no publication. A cleared preview can have a non-null version for stale-write detection. PUT example notation uses multipart file fields `light=preview.webp` and `dark=preview-dark.webp` with `x-thumbnail-version: none` for an initial write. DELETE uses the same version header with no body.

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

### Examples

The editor issues a JSON POST with the authenticated browser session. For example, a flowchart or brainstorm request is `{"prompt":"Review a draft and publish it after approval."}`.

```json
{
  "graph": {
    "title": "Publish a draft",
    "nodes": [
      {"id":"review","type":"decision","label":"Approved?"},
      {"id":"publish","type":"end","label":"Publish"}
    ],
    "edges":[{"source":"review","target":"publish","label":"Yes"}]
  }
}
```

A brainstorm response could be `{"brainstorm":{"title":"Review process","ideas":["Add a checklist","Assign a reviewer","Set a deadline"]}}`.

```json
{
  "content": {
    "title":"Draft workflow",
    "elements":[{"id":"e1","type":"note","text":"Review before publishing"}],
    "relationships":[]
  }
}
```

A response could be `{"summary":{"overview":"The board describes a publish workflow.","keyPoints":["Review precedes publication."],"actionItems":[]}}`. A denied generation returns `{"error":{"code":"FORBIDDEN","message":"You do not have access to AI on this board."}}`.

## Server Actions

Actions use Next.js Server Action invocation, including the action state used by the UI. The contracts below describe their arguments and returned state, without assigning them REST routes or status codes.

| Action | Required access and input | Result or failure |
|---|---|---|
| `signUp(previous, formData)` | Public. `email` is trimmed/lowercased and validated, up to 254 chars. `password` is 8–72 chars and at most 72 bytes. `confirmPassword` must match. | Redirect to dashboard if a session is created. Otherwise return confirmation or validation/provider feedback. |
| `signIn(previous, formData)` | Public. Valid normalized `email`, nonempty `password`. | Redirect to dashboard on success. Error state for invalid fields, throttling or failed sign-in. |
| `signOut()` | Ends the local session. No form fields. | Redirect to login on success. Throws a generic error on failure. |
| `createBoardAction(previous, formData)` | Signed-in requester. Trimmed `title` of 1–100 chars. | Success state with `boardId`. Owner is the verified requester. |
| `renameBoardAction(previous, formData)` | Owner. UUID `boardId`, trimmed `title` of 1–100 chars. | Success with `boardId`. Revalidates dashboard and board. |
| `deleteBoardAction(previous, formData)` | Owner. UUID `boardId`. | Success state after coordinated deletion. Revalidates dashboard and board. |
| `listMembersAction(boardId)` | Owner with `manageMembers`. Board UUID. | `{ok:true,data:[{userId,email,role}]}`. Owner and current members only. Email can be null. |
| `addMemberAction(input)` | Owner with `manageMembers`. `{boardId,email,role}`. Exact normalized email up to 254 chars, `editor` or `viewer`. | `{ok:true,data:null}`, or sanitized failure for invalid input, unknown account, throttling, owner or duplicate membership. |
| `updateMemberAction(input)` | Owner with `manageMembers`. `{boardId,userId,role}`. Both IDs are UUIDs and role is editor/viewer. | `{ok:true,data:null}` on success. Invalidates the affected live sessions when possible. |
| `removeMemberAction(input)` | Owner with `manageMembers`. `{boardId,userId}` UUIDs. | `{ok:true,data:null}` on success. Invalidates removed member sessions when possible. |

For example a rename form submits `{boardId: "<board UUID>", title: "Release plan"}` as FormData. A valid operation can return `{status:"success",boardId:"<board UUID>",message:"Board renamed successfully."}`. Board and auth errors use `{status:"error",message,fieldErrors?}`. Member action failures use `{ok:false,message}` and successful mutations revalidate the affected board. Sources [auth actions](../app/%28auth%29/actions.ts), [board actions](../app/%28workspace%29/dashboard/actions.ts), [member actions](../app/%28editor%29/boards/%5BboardId%5D/member-actions.ts).

## WebSocket lifecycle

`useBoardDocument` requests a new ticket through `POST /api/boards/[boardId]/sync-ticket`. The socket URL is `/connect/<boardId>?ticket=<signed-ticket>&sessionId=<sdk-id>&storeId=<sdk-id>` on the configured sync origin. Session and store IDs come from tldraw and are limited to 128 word/hyphen characters each. They identify a client session while the ticket supplies the verified identity. Tickets last 60 seconds and are scoped to a board, user, role and membership version. The ticket is sensitive and should be omitted from logs.

On upgrade the server verifies origin, ticket and current database access, then hands the socket to one authoritative room. Rejected upgrades use 400 for malformed connection metadata, 401 for invalid/expired tickets, 403 for origins outside the allowlist, 404 for inaccessible or stale roles, and 503 for service errors. tldraw manages the native handshake, diffs, presence and reconnect. Viewers connect in read-only mode and removed members receive a terminal denial. [Client](../components/whiteboard/use-board-document.ts) · [Sync server](../sync-server/server.ts)

## Internal sync control

The browser obtains a fresh ticket through the board-scoped sync-ticket POST. The WebSocket server checks the current role and membership version on the upgrade. Only privileged Next.js requests with an audience- and member-scoped owner ticket can call `POST /internal/boards/<boardId>/members/<memberId>`. Successful rechecks return 204. `DELETE /internal/boards/<boardId>` takes an owner deletion ticket with a separate audience and returns 204 after the coordinated deletion. Both take an `Authorization: Bearer <signed-ticket>` header with no body. The sync service also exposes `GET /health`, with `{"ok":true}` (200) or `{"ok":false}` (503 while stopping). Unauthorized or mis-scoped tickets return 401, missing/current-owner mismatches return 404, and service errors return 503.

Thumbnail version reads allow any board role. A write rechecks membership and its version at publication. A viewer or inaccessible board fails the initial check with 404. A concurrent version or permission conflict during publication returns 409. Dashboard signed image URLs last 120 seconds.
