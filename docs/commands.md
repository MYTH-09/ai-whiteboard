# Command reference

Run from the repository root. Script names come from [package.json](../package.json).

| Command | Purpose |
|---|---|
| `nvm use` / `node -v` / `npm -v` | Select pinned Node and verify tools. |
| `npm install -g npm@10.9.8` | Match the npm version pinned by CI if needed. |
| `npm ci` | Install exactly from the lockfile. |
| `cp -n .env.example .env.local` | Seed local configuration without replacing your existing file. |
| `openssl rand -hex 32` | Generate the shared sync secret locally. Keep the output private. |
| `npm run dev:all` | Start Next.js and sync together. |
| `npm run dev` / `npm run sync` | Start either service separately. |
| `curl --fail http://localhost:3000/api/health` | Web liveness. |
| `curl --fail http://127.0.0.1:3001/health` | Sync liveness. |
| `ss -ltnp` | Find listening processes and port conflicts on Linux. |
| `npm run lint` / `npm run typecheck` / `npm run check` | Run ESLint, TypeScript, or both. |
| `npm test` | Run Vitest once. |
| `npm test -- tests/unit/flowchart.test.ts` | Run a focused suite. |
| `npm run test:watch` / `npm run test:coverage` | Interactive testing or coverage. |
| `npm run build` / `npm start` | Build and serve Next.js. Start the sync service separately for boards. |
| `git status --short` / `git diff --check` | Inspect workspace and whitespace changes. |

## Supabase migrations and types

Review the project and target before applying any hosted changes. The checked-in CLI is Supabase 3.6.0.

```bash
npx supabase login
npx supabase link --project-ref YOUR_DEV_PROJECT_REF
npx supabase migration list --remote
npx supabase db push --remote --dry-run --skip-vault
```

After verifying the linked target and obtaining approval, apply the migration and regenerate types. If a hosted mutation requires explicit confirmation, use the CLI prompt or its documented `--yes` flag only for the approved target and operation.

```bash
npx supabase db push --remote --skip-vault
types_tmp=$(mktemp)
npx supabase gen types typescript --remote --schema public > "$types_tmp" &&
  mv "$types_tmp" types/database.ts
```

Prefer the temporary-file form above. The repository's `npm run db:types` still spells the target `--linked` and redirects straight into the tracked file. The installed CLI documents `--remote`. A direct shell redirect can truncate the destination even if the CLI fails.

## Opt-in Gemini smoke

With authorized disposable resources, set the smoke variables described in [development](development.md#environment), then run `npm run ai:smoke`. It uses a fixed synthetic prompt with real Gemini quota. It checks account and board ownership and uses the same PostgreSQL rate limiter. Keep tokens out of command arguments and shell history, and clean up temporary accounts or boards afterward.

## M6 tests and reports

| Command | Purpose |
|---|---|
| `npm run test:coverage` | Run Vitest and enforce global floors. Reports are in `coverage/`. |
| `npx playwright install chromium` | Install the browser matching the pinned test dependency. |
| `npx playwright install --with-deps chromium` | Install Chromium and its Linux system libraries for CI. |
| `npm run test:e2e` | Run isolated Chromium workflows with local fixtures. |
| `npm run test:e2e -- --grep "shares one board"` | Run the collaboration browser scenario. |
| `npm run test:e2e:ui` | Open interactive Playwright UI. |
| `npx playwright show-report` | Open the most recent report. |
| `gh run list --limit 5` | List recent GitHub Actions runs when the CLI is installed and authenticated. |
| `gh run view RUN_ID --log-failed` | Read failed job logs when the repository is accessible. |
