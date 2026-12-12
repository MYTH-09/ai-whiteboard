
## Run the canvas sync server

Use the pinned Node and npm versions. Copy `.env.example` to `.env.local` for a new setup, or add the canvas synchronization entries to your existing file. Set `SUPABASE_SECRET_KEY` to the development project's server-side key and generate a shared server-only `SYNC_TICKET_SECRET` with `openssl rand -hex 32`. Both processes read the shared ticket secret. The standalone process reads `.env` and `.env.local`, with shell environment variables taking precedence.

```sh
npm ci
npm run dev:all
```

Alternatively run `npm run dev` and `npm run sync` in separate terminals. Open `http://localhost:3000`. Check the sync process with `curl --fail http://127.0.0.1:3001/health`.

The browser connects to `NEXT_PUBLIC_SYNC_SERVER_URL` and its page origin must match an entry in `SYNC_ALLOWED_ORIGINS`. For example, if you open the app on `127.0.0.1`, configure that origin and a reachable WebSocket URL. Next.js uses `SYNC_SERVER_INTERNAL_URL` to coordinate board deletion. Keep the internal endpoint private. The sync listener defaults to `127.0.0.1:3001`.

Each board's document is stored under `SYNC_DATA_DIR` (default `.sync-data`). Keep that directory across restarts and run a single sync process per directory. Dashboard deletion requires the sync service and closes its room before removing the board row. Periodic reconciliation revokes access after out-of-band removals and retries orphaned file cleanup. During a brief disconnect, tldraw can retry pending edits while the tab stays open. Reloading or closing the tab can lose edits the server has yet to receive.
