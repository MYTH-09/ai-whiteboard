# Testing and verification

## Layers
Unit tests: pure schemas, layout, error mapping, admission logic, UI lifecycle. Integration: actual Supabase policies, auth, provider smoke, synchronization. Browser smoke: representative user journeys, native editor interactions and responsive layout. CI: lint/typecheck, tests and build. Mock provider in routine tests; live calls opt-in.

## Reported checkpoints
| Checkpoint | Tests |
|---|---:|
| M2 thumbnails | 96 |
| M3 infrastructure | 112 |
| M3 flowchart | 122 |
| M3 brainstorm/summary | 133 |
| M3 UI | 140 |
| M3 refinements | 143 |

At the M3 refinement checkpoint, lint/typecheck passed. The build passed at the earlier 140-test checkpoint. Browser smoke verified left formatting, responsive AI defaults, native elbows, dragging bindings, handwriting wrapping, undo/redo, sync and reload.

## Live results
| Feature | Gemini HTTP | End-to-end |
|---|---:|---:|
| Flowchart | 3.07s | 4.12s |
| Brainstorm | 1.45s | 2.44s |
| Summary | 2.94s | 4.15s |
First flowchart request HTTP 400; approved retry after provider schema simplification passed. One sample each is not a benchmark. Hosted browser interruption required local replay for persistence/undo/sync. Temporary hosted resources cleaned per report.

## Manual regression
Generate sequential, branching, cyclic and disconnected graphs; inspect labels, bindings, overlap and direction. Insert twice, move nodes, undo/redo, refresh and open second session. Brainstorm 12 long ideas; inspect wrapped handwriting. Summarize text and bound arrows; verify no invented tasks. Empty/oversized input should fail before quota. Check desktop/mobile, light/dark, stale responses and rate-limit feedback.

## M6 planned
Cross-user E2E, concurrency, recovery, security regression, performance and coverage. Do not claim load/chaos testing has already been performed.

## Where coverage lives

- [AI service](../tests/unit/ai-service.test.ts), [AI endpoints](../tests/unit/board-ai-routes.test.ts) and [flowchart endpoint](../tests/unit/flowchart-route.test.ts) exercise mocked provider responses and sanitized failures.
- [AI rate limits](../tests/unit/ai-rate-limit.test.ts) exercise the actual migration SQL with PGlite. [Boards RLS SQL](../supabase/tests/boards_rls.sql) is a separate manual transactional check using two authorized test identities. It is outside the Vitest command.
- [Canvas sync](../tests/unit/canvas-sync.test.ts) exercises the local server and storage with a test board directory. [Thumbnail scheduler](../tests/unit/thumbnail-scheduler.test.ts), [route](../tests/unit/thumbnail-route.test.ts) and [dashboard preview](../tests/components/dashboard/board-preview.test.tsx) cover timing, authorization, stale publication and fallback.
- [Flowcharts](../tests/unit/flowchart.test.ts), [brainstorming](../tests/unit/brainstorm.test.ts), [board extraction](../tests/unit/board-content.test.ts), [assistant](../tests/components/whiteboard/assistant-panel.test.tsx) and [editor shell](../tests/components/whiteboard/editor-shell.test.tsx) cover the AI editor path.
- [GitHub Actions](../.github/workflows/ci.yml) runs on pushes and pull requests targeting main. The quality job runs lint, typecheck and Vitest. The dependent build job uses public app configuration and does not require Gemini credentials.

## M4 membership policy fixture

[`board_members_rls.sql`](../supabase/tests/board_members_rls.sql) creates synthetic rows in a transaction, exercises the policies as owner, editor, viewer, unrelated authenticated user and anonymous user, then rolls back. The automated [PGlite test](../tests/unit/board-members-rls.test.ts) executes the same fixture and checks the rollback. [Authorization tests](../tests/unit/board-authorization.test.ts) cover the role matrix and current application permissions. For approved hosted verification, run `npx supabase db query --remote --file supabase/tests/board_members_rls.sql` against the reviewed target and confirm the CLI prompt.

## M4 Step 2 directory and dialog

The [directory SQL fixture](../supabase/tests/board_member_directory.sql) checks exact matching, lookup throttling across boards, daily quota, roster scoping and restricted function execution. It runs with the membership fixture in PGlite. It can also run against an approved hosted database in a rollback-only transaction. The [repository tests](../tests/unit/board-member-repository.test.ts) exercise authorization, normalized input, duplicate errors and scoped writes. The [Share dialog tests](../tests/components/whiteboard/share-dialog.test.tsx) cover loading, action feedback and roster refresh.

## M4 shared access checkpoint

Lint, TypeScript, all 172 tests, and the production build passed. The full suite ran before the browser harness. [The raw WebSocket test](../tests/unit/canvas-sync.test.ts) sends document diffs through a real tldraw sync server. It checks that viewer pushes are discarded, editor changes reach another session and persist, stale role and version tickets fail, out-of-band downgrades close stale sessions, and unrelated sessions survive revocation. [Application tests](../tests/unit/board-authorization.test.ts) check role-scoped tickets, thumbnail permissions, and requester AI admission.

[The shared access SQL fixture](../supabase/tests/shared_board_access.sql) verifies current thumbnail paths, excluded stale paths, restricted RPC execution, editor-only publication, and stale/revoked membership behavior. It passed both locally and on the approved linked project in a rollback-only transaction. A follow-up query found no retained fixtures.

The consolidated local Chromium smoke used separate authenticated owner, editor and viewer contexts, a loopback Supabase fixture, the real Next.js and SQLite sync processes, and mocked Gemini transport. It verified sharing and dashboard discovery, native editor drawing replicated to both other roles, viewer write denial, AI insertion and viewer summary, requester IDs at admission, active downgrade and removal, unchanged owner canvas and connection, shared thumbnail rendering, and document reload persistence. Measured from the fixture’s membership update to observed browser enforcement, downgrade took 1,016 ms and removal took 199 ms. These are single-run observations, not a network or production guarantee.

## M5 Step 1 presence checks

The [identity tests](../tests/unit/collaborator-identity.test.ts) cover normalization, deterministic color, unique-user grouping, role updates and client patch stamping. The [room protocol test](../tests/unit/canvas-sync.test.ts) sends viewer presence that claims another account and role. It verifies server-authored identity, board isolation, role transitions, viewer write rejection and exclusion from SQLite.

At the M5 Step 1 checkpoint, lint/typecheck and all 175 tests passed. The isolated Chromium smoke used three authenticated fixture identities, two tabs for one user, local Next.js and sync processes, and mocked Gemini. It verified role/name display, cursor movement and color, remote selection and follow, viewer read-only mode, one-tab disconnect, offline/reconnect, active downgrade and removal, light/dark and mobile layouts, AI insertion, and native formatting. The restart preserved the inserted shape in SQLite and rebuilt the roster from active sessions. No presence records persisted.

## M6 testing foundation

The unit and integration suite uses Node, jsdom, PGlite and the real native sync server in disposable SQLite directories. `npm run test:coverage` runs the suite and writes HTML, LCOV and machine-readable summary reports to `coverage/`. The scope covers `app/`, `lib/`, `components/`, `sync-server/` and `proxy.ts`. Type declarations are excluded. Test code, third-party packages, generated reports and framework build output are outside this application scope.

| Coverage scope | Statements | Branches | Functions | Lines |
|---|---:|---:|---:|---:|
| Original baseline | 56.27% | 50.50% | 49.37% | 57.82% |
| Expanded baseline including sync server and proxy | 56.69% | 51.97% | 50.36% | 58.64% |
| M6 Step 1 final | 58.81% | 53.38% | 51.82% | 61.17% |
| Regression floors | 56% | 51% | 50% | 58% |

The floors round down from the comparable expanded baseline. Review per-file misses in security-sensitive code even if the global floor passes. Raise floors when improvements are sustained. Do not exclude production code to make a threshold pass.

### CI and deferred browser automation

CI runs lint, typecheck with Next.js route generation, and Vitest coverage before the production build. It uploads the coverage report. Vitest retains its database policy, synchronization and authorization tests.

Automated E2E is future work. A browser suite would exercise protected routes, board management, AI insertion and cross-user permission changes through the real UI. The former Playwright suite passed three scenarios locally. In CI, Chromium installation failed when `ubuntu-latest` selected Ubuntu 26.04, which Playwright 1.58.2 did not support. A separate PR pinned Chromium to Ubuntu 24.04 and reached test execution, where browser assertions still timed out while waiting for the canvas connection or updated board title. [Chromium installation failure](https://github.com/MYTH-09/ai-whiteboard/actions/runs/49069157115) · [Browser assertion failures](https://github.com/MYTH-09/ai-whiteboard/actions/runs/49069937822)

Keep using manual browser smoke checks alongside integration tests. Before restoring browser automation to CI, validate the runner image and browser dependencies, establish explicit application and sync readiness checks, and confirm repeatable behavior on cold runners.

## M6 engineering review regressions

The [sync test](../tests/unit/canvas-sync.test.ts) checks that a replacement WebSocket closes its predecessor and leaves a separate session connected. The [thumbnail cleanup test](../tests/unit/thumbnail-cleanup.test.ts) confirms that a shared cancellation signal reaches both Storage listing and deletion. The [board action test](../tests/unit/boards/actions.test.ts) checks that unexpected backend details are excluded from logs and the public response. All run locally with Vitest. Automated browser E2E remains deferred.

Final local review verification passed lint and typecheck, all 184 Vitest tests, the existing coverage thresholds, and the production build. Coverage was 59.58% statements, 53.84% branches, 52.36% functions and 61.92% lines.

## Verified final M6 checkpoint

The local M6 log records 33 test files and 184 tests passing, the coverage below, a successful local build, and an npm audit report with zero known vulnerabilities at that time. The authenticated GitHub Actions log for commit `23a4823` independently confirms both quality and production build jobs succeeded. Its coverage differs slightly from the local run. [CI run 49071754651](https://github.com/MYTH-09/ai-whiteboard/actions/runs/49071754651)

| Recorded run | Tests | Statements | Branches | Functions | Lines |
|---|---:|---:|---:|---:|---:|
| Local M6 hardening | 184 | 59.58% | 53.84% | 52.36% | 61.92% |
| GitHub Actions M6 hardening | 184 | 59.53% | 53.77% | 52.36% | 61.92% |
| Current floors | — | 56% | 51% | 50% | 58% |

The clean-checkout quality job runs `npm ci`, lint and `next typegen && tsc --noEmit`, then Vitest with coverage. The quality runner is Ubuntu 24.04. The dependent production build uses `ubuntu-latest` and public loopback placeholders. Earlier CI failed at `app/layout.tsx` with `TS2304` because plain TypeScript ran before Next generated `LayoutProps`. Integrating type generation into the typecheck command fixed that dependency. [CI workflow](../.github/workflows/ci.yml) · [Original typecheck failure](https://github.com/MYTH-09/ai-whiteboard/actions/runs/49068241420)

These are checkpoint observations. Coverage omits browser behavior outside Vitest, test SQL runs on local PGlite fixtures, and the repository has no continuing browser automation. The successful CI run does not verify a hosted deployment, all Supabase service configuration, stress behavior or backup recovery.
