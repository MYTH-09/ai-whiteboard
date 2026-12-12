
## Run the canvas sync server

Use the pinned Node and npm versions. Copy `.env.example` to `.env.local` for a new setup, or add the canvas synchronization entries to your existing file. Set `SUPABASE_SECRET_KEY` to the development project's server-side key and generate a shared server-only `SYNC_TICKET_SECRET` with `openssl rand -hex 32`. Both processes read the shared ticket secret. The standalone process reads `.env` and `.env.local`, with shell environment variables taking precedence.

```sh
npm ci
npm run dev:all
```

Alternatively run `npm run dev` and `npm run sync` in separate terminals. Open `http://localhost:3000`. Check the sync process with `curl --fail http://127.0.0.1:3001/health`.

The browser connects to `NEXT_PUBLIC_SYNC_SERVER_URL` and its page origin must match an entry in `SYNC_ALLOWED_ORIGINS`. For example, if you open the app on `127.0.0.1`, configure that origin and a reachable WebSocket URL. Next.js uses `SYNC_SERVER_INTERNAL_URL` to coordinate board deletion. Keep the internal endpoint private. The sync listener defaults to `127.0.0.1:3001`.

Each board's document is stored under `SYNC_DATA_DIR` (default `.sync-data`). Keep that directory across restarts and run a single sync process per directory. Dashboard deletion requires the sync service and closes its room before removing the board row. Periodic reconciliation revokes access after out-of-band removals and retries orphaned file cleanup. During a brief disconnect, tldraw can retry pending edits while the tab stays open. Reloading or closing the tab can lose edits the server has yet to receive.

## Apply board thumbnails

With the intended development project linked, inspect the migration plan before applying it. The migration adds nullable thumbnail metadata and a private `board-thumbnails` bucket. It leaves existing board write grants in place.

```sh
npx supabase db push --remote --dry-run --skip-vault
npx supabase db push --remote --skip-vault
npx supabase gen types typescript --remote --schema public > /tmp/ai-whiteboard-db-types.ts &&
  mv /tmp/ai-whiteboard-db-types.ts types/database.ts
```

Board previews are derived from the first page and written after edits settle while the editor is connected. A new preview can take up to the 30-second write interval after a previous one. Keep the editor open until the preview has had time to upload. The dashboard signs private previews at render time and shows its existing placeholder if the image cannot load. Dashboard board deletion removes the board's thumbnail objects on a best-effort basis.

## Gemini structured output

AI is server-only. Set `GEMINI_API_KEY` and `GEMINI_MODEL` in `.env.local` when using AI. The recommended economical model is [Gemini 3.1 Flash-Lite](https://aistudio.google.com/docs/models/gemini-3.1-flash-lite), whose stable identifier is `gemini-3.1-flash-lite` and which supports structured output. Keep the Gemini and Supabase secret keys server-side. AI limits default to `AI_TIMEOUT_MS=30000`, `AI_REQUESTS_PER_MINUTE=5`, `AI_REQUESTS_PER_DAY=30`, and `AI_MAX_CONCURRENT=1`.

On an approved linked Supabase project, inspect and apply the rate-limit migration and regenerate the public types:

```sh
npx supabase db push --remote --dry-run --skip-vault
npx supabase db push --remote --skip-vault
npx supabase gen types typescript --remote --schema public > /tmp/ai-whiteboard-db-types.ts &&
  mv /tmp/ai-whiteboard-db-types.ts types/database.ts
```

For the optional live smoke test, set `AI_SMOKE_ACCESS_TOKEN` to a short-lived Supabase session access token for an authorized test account and `AI_SMOKE_BOARD_ID` to a board it owns. The command verifies ownership, acquires a rate-limit lease, and sends a fixed synthetic prompt that does not read canvas content:

```sh
npm run ai:smoke
```

The smoke test uses live Gemini quota. Automated tests mock Gemini and run the rate-limit SQL against a disposable PostgreSQL engine. Request cancellation aborts the SDK HTTP call. Gemini may continue processing it and bill for usage, so timed-out requests retain their concurrency lease until its short expiry. [Gemini SDK cancellation](https://googleapis.github.io/js-genai/release_docs/interfaces/types.GenerateContentConfig.html#abortsignal)
