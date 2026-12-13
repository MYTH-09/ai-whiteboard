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
