# Vitest quality gates and deferred browser automation

**Status** · Accepted. Browser E2E is deferred.

## Context and problem

The project needs repeatable checks without production accounts, hosted mutations or AI quota. The browser E2E experiment passed locally but hit runner incompatibility in CI, followed by assertion timeouts after a runner pin experiment.

## Decision and rationale

Keep lint, Next route type generation and TypeScript, Vitest coverage, and a production build in CI. Use PGlite for real policy SQL and temporary SQLite files with native WebSockets for sync integration. Keep focused UI tests and recorded manual browser smoke checks. Remove the Playwright dependency, harness and job from the current scope.

The observed alternatives were keeping an automated Chromium job, pinning its runner, and moving browser verification to manual checks for this release scope. Retrospectively, a dedicated browser test environment with stable services could improve reproducibility if the project brings automation back.

## Trade-offs and consequences

Removing the job removes automatic end-to-end UI regression detection. Lower-layer tests preserve direct coverage of RLS, role authorization and sync behavior. Future browser work should verify the runner and browser versions, use explicit service readiness criteria and keep authentication, fixture data and provider calls isolated.

[CI workflow](../../.github/workflows/ci.yml) · [Vitest configuration](../../vitest.config.ts) · [Testing history](../testing.md)
