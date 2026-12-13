# M6 Step 1 — Testing and CI

## Test at the boundary that can fail

A unit test checks one behavior in isolation. The collaborator identity tests check grouping and role changes without a browser. An integration test exercises real components together. The sync protocol test uses WebSockets and SQLite, and the RLS tests execute the migrations in PostgreSQL through PGlite. An end-to-end test exercises the feature through the browser, the real Next.js requests and the sync server. A smoke test is a small representative run that answers whether the main workflow works. A regression test fixes a previously missed behavior in place so it stays correct.

The testing pyramid favors many fast checks and a few broad browser scenarios. An RLS regression belongs in SQL even if a browser test already checks that a button is hidden. Conversely, a correctly authorized endpoint can still be unusable if the dialog loses focus or never refreshes. Browser tests catch those interaction failures.

```mermaid
flowchart TD
    Browser[Future automated browser workflows]
    Integration[Integration: SQL, WebSocket and SQLite]
    Unit[Unit: schemas, authorization and UI state]
    Browser --> Integration --> Unit
```

## Coverage measures what executed

Statements measure executable operations. Branches measure alternatives such as both outcomes of a permission check. Functions measure how many callable units ran. Lines count source lines exercised. High coverage can still miss a broken assertion. For example, testing a signed-in redirect alone exercises the redirect helper but doesn't prove a rejected claim fails closed. The session boundary test covers both and checks which headers and cookies survive login redirects.

We measure all application files in scope, including files tests never load. The floors reflect the expanded baseline. They are a guard against regression, with application-owned code excluded only when it falls outside the stated scope.

## Fixtures, stubs and isolation

A fixture supplies repeatable inputs, such as synthetic board owners or membership rows. PGlite runs actual RLS and quota SQL in a disposable database. The WebSocket tests use the real sync server and temporary SQLite directories. Unit tests stub Gemini to exercise response validation and quota behavior without calling the provider. These checks complement manual browser verification.

## CI diagnosis and pipeline

A pipeline contains jobs, each executed on a runner. The quality job uses Ubuntu 24.04 and runs lint, typecheck and Vitest with coverage. The dependent job builds the application. Coverage reports are uploaded as artifacts.

On a fresh runner, plain `tsc --noEmit` failed with `TS2304` because Next.js had not generated the global `LayoutProps` helper. The typecheck script now runs `next typegen && tsc --noEmit`. [Failed quality run](https://github.com/MYTH-09/ai-whiteboard/actions/runs/49068241420)

```mermaid
flowchart LR
    Push[Push or pull request] --> Quality[Install, lint, typecheck and Vitest coverage]
    Quality --> Build[Production build]
    Quality --> Coverage[Coverage artifact]
```

## Future automated E2E

Browser automation can verify how authentication, rendering, permissions and synchronization work together. Isolated browser contexts let different identities edit or view the same board while keeping their cookies separate. Those tests depend on an operating system, browser binaries, application startup and asynchronous UI state. Prefer explicit readiness checks and accessible locators when introducing them again.

The prior local suite passed all three scenarios. CI first failed to install Chromium under Ubuntu 26.04. After pinning the browser job to Ubuntu 24.04 on a PR, installation succeeded but assertions timed out while waiting for canvas connection or board rename. A local development server lock and an overlay intercepting a menu click also complicated the earlier harness. Automated E2E is deferred while the project keeps Vitest, coverage and production build verification. [CI and deferred browser automation](../testing.md#ci-and-deferred-browser-automation)

Use the [command reference](../commands.md#lint-types-tests-and-coverage) for current local checks.

## Read a CI failure before changing CI

1. Find the failed job and command. If TypeScript reports a missing framework-generated helper, compare generated files on a clean checkout with those on a machine that has already run the dev server.
2. Repair the dependency between steps. `next typegen` generates the types the TypeScript step consumes. `&&` stops the second command if generation fails.
3. Separate an environment failure from a workflow assertion. A Chromium install error on Ubuntu 26.04 differs from a successful install followed by a canvas-connection timeout. The latter does not establish a product root cause by itself.
4. Record local results and remote results separately. The M6 remote quality and build jobs passed on the checkpoint commit. The final CI workflow no longer includes Playwright. [Recorded results and CI runs](../testing.md#verified-final-m6-checkpoint)

```sh
next typegen && tsc --noEmit
```

## Coverage exercise

Imagine testing a permission check with an owner fixture and getting a green test. The owner branch ran, but the forbidden branch might still contain a bug. Add a different identity, assert the actual rejection, and choose a boundary that matters. An RLS check should assert that the database returns no accessible row using a restricted role. A mocked provider call can prove the HTTP response mapping and that rejected requests consume no provider quota. It cannot establish live model behavior.

The current V8 coverage floors are 56% statements, 51% branches, 50% functions and 58% lines. The recorded local checkpoint had 184 passing tests and coverage of 59.58%, 53.84%, 52.36% and 61.92% in that order. Treat those measurements as historical evidence, with the configuration providing the reusable gate. [Vitest configuration](../../vitest.config.ts)
