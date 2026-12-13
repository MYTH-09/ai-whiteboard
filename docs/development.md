# Development and setup

- [Clone and install](#clone-and-install)
- [Supabase setup](#supabase-setup)
- [Environment](#environment)
- [Run the services](#run-the-services)
- [Local production build](#local-production-build)
- [Testing on a fresh checkout](#testing-on-a-fresh-checkout)

## Clone and install

Prerequisites are Git, Node **22.23.1**, npm **10.9.8**, and a Supabase development project. Use Node's native SQLite module through the sync process. The repository does not require a Docker stack. Gemini is optional for local drawing and collaboration.

```bash
git clone https://github.com/MYTH-09/ai-whiteboard.git
cd ai-whiteboard
nvm install
nvm use
node -v
npm -v
npm ci
cp -n .env.example .env.local
```

## Supabase setup

1. Create or select a dedicated development project. In Supabase Auth enable email/password and configure whether email confirmation is required. Set the local site URL and allow `http://localhost:3000/auth/confirm` for confirmation redirects. Configure email delivery for accounts that need confirmation. Open the link from the initiating browser when possible, since that browser holds the PKCE verifier.
2. Fill in the project URL and publishable key in `.env.local`. Set `SUPABASE_SECRET_KEY` from the development project. Keep that key server-side.
3. Authenticate the CLI, link the intended project and review the migration list and dry-run output. Apply only after verifying the target and approval. The migrations create the board schema, membership policies, quota functions and the private `board-thumbnails` bucket. Do not make that bucket public or add general uploads.
4. Generate public TypeScript database types from the migrated schema using a temporary file. Follow the [Supabase migration and type commands](commands.md#supabase-migrations-and-types).

## Environment

Copy [`.env.example`](../.env.example) to `.env.local` on a fresh setup. Keep actual configuration out of Git. The standalone Node process reads `.env` and `.env.local` if present. Shell values take precedence. Both processes need the same ticket secret.

| Variable | Development value or purpose |
|---|---|
| `NEXT_PUBLIC_APP_URL` | `http://localhost:3000`. App origin and auth redirects. |
| `NEXT_PUBLIC_SUPABASE_URL` | Development project URL. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Browser-capable key. RLS still applies. |
| `SUPABASE_SECRET_KEY` | Server only. Required by the sync process, privileged thumbnail operations and the AI limiter. |
| `NEXT_PUBLIC_SYNC_SERVER_URL` | `ws://localhost:3001`. Browser-reachable socket base. |
| `SYNC_SERVER_INTERNAL_URL` | `http://127.0.0.1:3001`. Private deletion and membership invalidation endpoint base. |
| `SYNC_TICKET_SECRET` | Shared server-only signing secret, at least 32 bytes. Generate locally with `openssl rand -hex 32`. |
| `SYNC_HOST`, `SYNC_PORT` | Default listener `127.0.0.1:3001`. |
| `SYNC_ALLOWED_ORIGINS` | Exact comma-separated HTTP(S) origins. Falls back to app origin, then localhost on port 3000. |
| `SYNC_DATA_DIR` | `.sync-data` by default. Durable writable directory, one sync process per directory. |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Lazy AI config. The example and historical live verification use `gemini-3.1-flash-lite`. |
| `AI_TIMEOUT_MS`, `AI_REQUESTS_PER_MINUTE`, `AI_REQUESTS_PER_DAY`, `AI_MAX_CONCURRENT` | Defaults 30000, 5, 30 and 1. Validated by [getAIConfig](../lib/ai/config.ts). |
| `AI_SMOKE_ACCESS_TOKEN`, `AI_SMOKE_BOARD_ID` | Optional live CLI only. Use a short-lived session with AI generation permission and a disposable board. |

## Run the services

Generate a local secret with `openssl rand -hex 32`. Store the result as `SYNC_TICKET_SECRET` in `.env.local`. Both processes need the same value. Set `GEMINI_API_KEY` and `GEMINI_MODEL` if you need AI. The model ID in the example is the one used for historical live verification. Standard Vitest tests mock the provider. The optional smoke command really consumes quota and requires an authorized session and board.

```bash
npm run dev:all
curl --fail http://localhost:3000/api/health
curl --fail http://127.0.0.1:3001/health
```

The web app defaults to port 3000, the sync process to port 3001. Run `npm run dev` and `npm run sync` separately when diagnosing one process. `dev:all` stops both if either exits. The health routes test liveness only. The browser URL must match an allowed origin exactly and be able to reach the configured WebSocket URL.

SQLite files and any WAL sidecars are stored under `SYNC_DATA_DIR`, default `.sync-data`. Keep the directory outside Git and use a single authoritative process per board. It is durable document storage. It can contain private board content.

## Local production build

```bash
npm run build
npm start
```

Start `npm run sync` separately. Set the public environment values before building because public Next.js variables can be embedded in the client bundle. Configure secret values for server runtime and keep them out of client bundles, screenshots and logs. The build retains the existing Google Fonts dependency. A public deployment needs WSS, a private sync control path, durable disk and licensing clearance. [Deployment boundaries](architecture.md#failure-handling-and-topology)

If a process does not start or a feature fails, use the [troubleshooting guide](troubleshooting.md).

## Sharing setup

Apply the approved member directory migration using the [migration workflow](commands.md#supabase-migrations-and-types). It uses the existing server-only `SUPABASE_SECRET_KEY`. No additional environment values are required. To check the workflow, open a board as its owner, open **Share**, and add an existing registered account by exact email. Check role changes and confirmed removal in the roster. A copied link is the regular board URL. Sign in separately as the member to test dashboard discovery and their canvas permissions. Restart both processes together after updating the ticket contract.

## Check presence locally

Start both services as usual. Use separate browser profiles for different test identities and a second tab for one identity. The collaborator button shows the connected count and its roster. Move the pointer and select a shape on the same page to see native overlays, or choose **Follow** to track another viewport. Closing a tab can leave its last presence visible briefly during the SDK reconnection grace period. No new environment variables or migrations are needed.

## Testing on a fresh checkout

Install with `npm ci` using the pinned Node and npm versions. Run `npm run check` and `npm run test:coverage`. The typecheck script runs `next typegen` before TypeScript, so a fresh checkout does not need a prior development server or build. CI runs lint, typecheck and Vitest coverage, followed by a production build with loopback public placeholders. These checks need neither hosted Supabase credentials nor a Gemini key.

Automated browser E2E testing is deferred. Use the [manual regression scenarios](testing.md#manual-regression) for browser verification.
