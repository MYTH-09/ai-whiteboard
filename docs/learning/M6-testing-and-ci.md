# M6 Step 1 — Testing and CI

## Test at the boundary that can fail

A unit test checks one behavior in isolation. The collaborator identity tests check grouping and role changes without a browser. An integration test exercises real components together. The sync protocol test uses WebSockets and SQLite, and the RLS tests execute the migrations in PostgreSQL through PGlite. An end-to-end test exercises the feature through the browser, the real Next.js requests and the sync server. A smoke test is a small representative run that answers whether the main workflow works. A regression test fixes a previously missed behavior in place so it stays correct.

The testing pyramid favors many fast checks and a few broad browser scenarios. An RLS regression belongs in SQL even if a browser test already checks that a button is hidden. Conversely, a correctly authorized endpoint can still be unusable if the dialog loses focus or never refreshes. Browser tests catch those interaction failures.

```mermaid
flowchart TD
    Browser[Browser workflows]
    Integration[Integration: SQL, WebSocket and SQLite]
    Unit[Unit: schemas, authorization and UI state]
    Browser --> Integration --> Unit
```

## Coverage measures what executed

Statements measure executable operations. Branches measure alternatives such as both outcomes of a permission check. Functions measure how many callable units ran. Lines count source lines exercised. High coverage can still miss a broken assertion. For example, testing a signed-in redirect alone exercises the redirect helper but doesn't prove a rejected claim fails closed. The session boundary test covers both and checks which headers and cookies survive login redirects.

We measure all application files in scope, including files tests never load. The floors reflect the expanded baseline. They are a guard against regression, with application-owned code excluded only when it falls outside the stated scope.

## Fixtures, stubs and isolation

A fixture supplies repeatable test inputs. The browser uses synthetic owner, editor and viewer accounts and creates boards through the UI. The Supabase fixture stands in for the Auth and PostgREST service interfaces. Gemini structured generation uses a deterministic stub at the HTTP boundary. Neither mock proves that the external service behaves the same way in production. PGlite runs actual RLS and quota SQL, while the native sync process uses real SQLite and WebSockets. This avoids Docker, hosted resources, email delivery and Gemini quota at the cost of leaving real service integration to separately authorized testing.

Playwright browser contexts have separate cookies and storage. That makes owner/editor/viewer checks more realistic than switching one shared session between users. Assertions such as `toBeVisible()` retry until the browser reaches the expected state. Prefer them over arbitrary sleeps. The browser server starts once, but test boards are disposable and the whole in-memory directory and temporary SQLite directory are thrown away with the server.

```ts
const editor = await sessions.signIn("editor");
const shared = editor.getByRole("region", { name: "Shared with you" });
await expect(shared.getByRole("link", { name: /Shared permission flow/ })).toContainText("Editor");
```

The accessible heading and role label are the API exercised here. Canvas tools use native SDK test IDs and narrowly scoped selectors. Test fixtures live under `tests/e2e/` and are never loaded by the regular application entry points.

## CI diagnosis and pipeline

The prior GitHub Actions failure remains unconfirmed. The GitHub CLI was absent and the unauthenticated Actions API returned 404. The pinned local Node and npm worked with `npm ci`. The build with blank Supabase inputs succeeded, so those values could not be established as the cause of the remote failure. The workflow now provides deterministic loopback public inputs for the build and uses an independently started fixture for browser coverage. Review a new remote run before calling CI repaired.

The local browser harness reproduced a separate startup issue. Next.js refused a second dev process in the same workspace because the existing dev server held its lock. The test launcher now isolates the source and build output, hard-links the installed dependencies, and excludes local environment files. The browser test opens the logout menu by keyboard because the dev badge can intercept pointer clicks.

A pipeline is the overall workflow. Jobs run on separate runners, each a fresh environment. This repository checks lint and TypeScript, then runs Vitest with coverage. After that job passes, the build and Chromium jobs can run on separate runners. This keeps test databases and browsers from competing for one runner. Actions cancels superseded runs on the same branch or pull request. Reports, Playwright traces and screenshots are artifacts retained for debugging.

```mermaid
flowchart LR
    Push[Push or pull request] --> Quality[Install, lint, typecheck and coverage]
    Quality --> Build[Production build]
    Quality --> E2E[Chromium with isolated services]
    Quality --> Coverage[Coverage artifact]
    E2E --> Failure[Trace and screenshots on failure]
```

Use the [command reference](../commands.md#m6-tests-and-reports) for local checks. Keep browser and coverage runs separate locally. M6 Step 2 will expand failure and recovery verification. M6 Step 3 will cover performance and security auditing.
