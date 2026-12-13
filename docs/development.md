# Development and setup

Use Node.js 22.23.1 from [`.nvmrc`](../.nvmrc), npm 10.9.8, and an approved cloud-hosted Supabase development project. The current checkout has no Dockerfile or Compose workflow. Start from the [README](../README.md), then link the intended project and follow the [migration commands](commands.md#supabase-migrations-and-types). In Supabase Auth, allow the app's confirmation redirect (locally `http://localhost:3000/auth/confirm`) and configure email confirmation and delivery. A confirmation link that reaches a browser without the PKCE verifier can fail; retry in the browser that started signup.

## Environment

Copy [`.env.example`](../.env.example) to `.env.local` on a fresh setup. Keep actual configuration out of Git. The standalone Node process reads `.env` and `.env.local` if present. Shell values take precedence. Both processes need the same ticket secret.

| Variable | Development value or purpose |
|---|---|
| `NEXT_PUBLIC_APP_URL` | `http://localhost:3000`. App origin and auth redirects. |
| `NEXT_PUBLIC_SUPABASE_URL` | Development project URL. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Browser-capable key. RLS still applies. |
| `SUPABASE_SECRET_KEY` | Server only. Required by the sync process, privileged thumbnail operations and the AI limiter. |
| `NEXT_PUBLIC_SYNC_SERVER_URL` | `ws://localhost:3001`. Browser-reachable socket base. |
| `SYNC_SERVER_INTERNAL_URL` | `http://127.0.0.1:3001`. Private board deletion endpoint base. |
| `SYNC_TICKET_SECRET` | Shared server-only signing secret, at least 32 bytes. Generate locally with `openssl rand -hex 32`. |
| `SYNC_HOST`, `SYNC_PORT` | Default listener `127.0.0.1:3001`. |
| `SYNC_ALLOWED_ORIGINS` | Exact comma-separated HTTP(S) origins. Falls back to app origin, then localhost on port 3000. |
| `SYNC_DATA_DIR` | `.sync-data` by default. Durable writable directory, one sync process per directory. |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Lazy AI config. The example and historical live verification use `gemini-3.1-flash-lite`. |
| `AI_TIMEOUT_MS`, `AI_REQUESTS_PER_MINUTE`, `AI_REQUESTS_PER_DAY`, `AI_MAX_CONCURRENT` | Defaults 30000, 5, 30 and 1. Validated by [getAIConfig](../lib/ai/config.ts). |
| `AI_SMOKE_ACCESS_TOKEN`, `AI_SMOKE_BOARD_ID` | Optional live CLI only. Use a short-lived owner session and disposable board. |

## Troubleshooting

| Symptom | Cause or next check |
|---|---|
| Both processes exit from `npm run dev:all` | `concurrently --kill-others` stops the peer when one process exits. Check the first error. A blank `SUPABASE_SECRET_KEY` stops sync startup; use the server-side key and restart. A missing optional `.env` file alone is harmless. |
| Board loads but sync fails | Check sync health, the ticket POST, the exact browser origin, and that both processes share the ticket secret. `localhost` and `127.0.0.1` are distinct browser origins. Avoid printing the socket query string. |
| Board not found | Sign in as its owner. An existing SQLite file does not make a deleted or inaccessible board available. |
| Preview missing or stale | Keep the editor open and connected through the debounce and possible 30-second write delay. Return to the dashboard to obtain fresh signed URLs. Preview failure is independent of persistence. |
| Gemini HTTP 400 on complex structured schema | M3 live verification exposed provider schema complexity limits. Flowchart provider schemas omit large array bounds. Strict Zod limits still apply after generation. |
| SQLite experimental warning | Node 22 emits it for `node:sqlite`; the sync process can still run. |
| Styling build error from the early Tailwind loader | The repository replaced the dedicated loader with `@tailwindcss/postcss` in [postcss.config.mjs](../postcss.config.mjs). Turbopack remains enabled. See [decisions](decisions.md). |

See [commands](commands.md) for health checks, optional smoke tests and CI equivalents.

## Sharing setup

Apply the approved member directory migration using the [migration workflow](commands.md#supabase-migrations-and-types). It uses the existing server-only `SUPABASE_SECRET_KEY`. No additional environment values are required. To check the workflow, open a board as its owner, open **Share**, and add an existing registered account by exact email. Check role changes and confirmed removal in the roster. A copied link is the regular board URL. Sign in separately as the member to test dashboard discovery and their canvas permissions. Restart both Next.js and the sync server after updating to Step 3 so ticket claims and WebSocket enforcement agree.

## Check presence locally

Start both services as usual. Use separate browser profiles for different test identities and a second tab for one identity. The collaborator button shows the connected count and its roster. Move the pointer and select a shape on the same page to see native overlays, or choose **Follow** to track another viewport. Closing a tab can leave its last presence visible briefly during the SDK reconnection grace period. No new environment variables or migrations are needed.

## Testing on a fresh checkout

Use the pinned Node and npm from the repository. Install once with `npm ci`, then run `npm run check` and `npm run test:coverage`. For browser verification install Chromium with `npx playwright install chromium`, then run `npm run test:e2e` or `npm run test:e2e:ui`. Linux CI also installs browser OS libraries with `npx playwright install --with-deps chromium`.

The browser harness launches its own services on loopback ports 3210–3212 and uses synthetic accounts. Keep those ports available. It overrides the application endpoints and credentials required by the suites, uses a disposable workspace with temporary SQLite data, and cleans up on shutdown. Prefer running coverage and the browser suite sequentially locally. The production build job uses loopback public placeholders and does not start services or require secrets.
