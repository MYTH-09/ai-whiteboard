# Command reference

## Quick resume

1. Run `git status --short` and `git branch --show-current`. Review working changes before switching branches.
2. Run `nvm use`, verify Node/npm, then run `npm ci` if the install is missing or the lockfile changed.
3. Confirm `.env.local` and the intended development project without printing any values.
4. Start `npm run dev:all` and check both health routes.
5. Run the checks relevant to your changes. See the [setup guide](development.md) for a fresh clone.

Sections [runtime](#runtime-installation-and-environment) · [services](#development-services) · [quality](#lint-types-tests-and-coverage) · [Supabase](#supabase-migrations-and-types) · [SQLite](#sqlite-and-local-data) · [CI](#github-actions) · [Git and releases](#git-branches-and-release-history).

## Runtime, installation and environment

| Command | When and what to expect |
|---|---|
| `nvm install` then `nvm use` | Read `.nvmrc` and install/select Node 22.23.1. Run `node -v` and `npm -v` to diagnose engine mismatches. |
| `npm install -g npm@10.9.8` | Match `packageManager` and CI when npm differs. |
| `npm ci` | Rebuild `node_modules` from the lockfile. A manifest/lock mismatch fails and should be reviewed. |
| `npm ls --depth=0` | Inspect installed direct versions. |
| `npm install --save-exact <package>@<version>` | Make an intentional dependency change and review manifest/lockfile changes. |
| `npm audit` | Inspect known vulnerability advisories. Review their applicability before changing versions. |
| `cp -n .env.example .env.local` | Seed the ignored file without overwriting the existing one. |
| `openssl rand -hex 32` | Generate a ticket secret. Store it in the environment file privately. |

## Development services

| Command | Purpose |
|---|---|
| `npm run dev:all` | Start Next.js and the sync service. One failing process stops the other. |
| `npm run dev` / `npm run sync` | Start services separately while debugging. |
| `curl --fail http://localhost:3000/api/health` | Web liveness. |
| `curl --fail http://127.0.0.1:3001/health` | Sync liveness. |
| `ss -ltnp` on Linux | Identify port owners before stopping your process with Ctrl-C or a targeted `kill -TERM <pid>`. |

## Lint, types, tests and coverage

| Command | Purpose |
|---|---|
| `npm run lint` | Run ESLint without edits. There is no dedicated formatter script. Use ESLint fixes only on reviewed paths, and review the diff. |
| `npx --no-install next typegen` | Generate Next.js route helpers without building. Useful when `LayoutProps` is missing in a fresh checkout. |
| `npm run typecheck` | Generate route types and run TypeScript without emitting application code. |
| `npm run check` | Run lint then typecheck, as in CI. |
| `npm test` | Run Vitest unit and integration tests once. |
| `npm test -- tests/unit/canvas-sync.test.ts` | Run the local native sync integration case family. |
| `npm run test:watch` | Watch locally during development. |
| `npm run test:coverage` | Enforce Vitest thresholds. Inspect `coverage/index.html`, `coverage/lcov.info`, or `coverage/coverage-summary.json`. |
| `npm run build` then `npm start` | Verify/build and serve Next.js. Run `npm run sync` separately for boards. |

### Build cache cleanup

First stop your dev server. Removing `.next` discards generated types and cached build output, so regenerate types or rebuild afterward. From the repository root, `rm -r .next` is a destructive cache cleanup. Do not use it on `.sync-data` or on a live deployment directory.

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

Run `npx --no-install supabase --version` and inspect command help before using a different CLI version. With this installed CLI, the default target for database operations is local. Omitting `--remote` can try an unavailable local service. A linked project must be the intended target before remote reads or writes.

## Opt-in Gemini smoke

With authorized disposable resources, set the smoke variables described in [development](development.md#environment), then run `npm run ai:smoke`. It uses a fixed synthetic prompt with real Gemini quota. It verifies the account and board AI generation permission and uses the same PostgreSQL rate limiter. Keep tokens out of command arguments and shell history, and clean up temporary accounts or boards afterward.

## SQLite and local data

```bash
ls -la .sync-data
sqlite3 -readonly '.sync-data/<board-uuid>.sqlite' '.tables'
```

Use the installed system `sqlite3` CLI if available. Replace the placeholder with a local board UUID. Inspect schema read-only and keep board contents private. For copy/export use a consistent SQLite backup method rather than copying only a live WAL database's main file. **Deleting the data directory deletes local canvas documents.** A fresh npm install or Next cache cleanup does not need to touch it.

## GitHub Actions

```bash
gh auth status
gh run list --workflow ci.yml --limit 5
gh run view RUN_ID
gh run view RUN_ID --log-failed
```

Use authenticated access if the repository is private. Check the run's commit SHA, failed job and exact command before diagnosing. The quality job must pass before the production build runs. Download available coverage artifacts with `gh run download RUN_ID -n vitest-coverage` when you need the original report.

## Git branches and release history

| Command | Purpose |
|---|---|
| `git status --short` / `git diff --check` | Inspect local changes and whitespace errors. |
| `git log --oneline -15` / `git tag -n` | Review recent changes and recorded milestones. Tags already present include `m1-auth-board-management`, `m3-ai-capabilities`, `m4-sharing-permissions` and `m6-testing-hardening`. |
| `git switch -c <branch>` | Start an isolated branch for new work. |
| `git add <reviewed-paths>` and `git commit -m "<message>"` | Record reviewed changes when authorized. Inspect the staged diff before committing. |
| `git tag -a <version> -m "<notes>"` | Create an annotated local tag after owner approval. |
| `gh release create <tag> --draft --notes-file <notes.md>` | Create a hosted draft release only once authorized and licensing/release requirements are met. |

Commit, push and release commands modify state. Run them only when authorized. Avoid destructive resets on a working tree with uncommitted changes.
