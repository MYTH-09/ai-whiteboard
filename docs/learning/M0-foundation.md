# M0 — Foundation

## Runtime and dependency management
Node executes JavaScript outside the browser. npm resolves packages; package.json describes requirements and package-lock.json records resolved dependency versions. `npm ci` installs from the lockfile and fails when it disagrees with package.json. Pinning Node and npm reduces environment drift. TypeScript checks types before execution, but does not validate untrusted JSON at runtime; Zod fills that gap.

## Next.js architecture
App Router maps folders to routes. Server Components can access server-only resources; Client Components handle state, events and browser APIs. A client-only dynamic import is appropriate for tldraw because it depends on browser capabilities. Route handlers implement HTTP APIs; server actions handle form mutations. Route groups organize layouts without changing URLs. Suspense boundaries allow loading shells while dynamic work resolves.

## Configuration
NEXT_PUBLIC variables may enter browser bundles. Secrets must stay in server-only modules. Lazy environment validation prevents missing optional AI credentials from breaking unrelated pages. `.env.example` documents names without values. Tailwind uses PostCSS; the earlier incompatible loader was removed. CI runs lint, typecheck, tests and build with public configuration only.

## Practice
Explain why npm ci differs from npm install, why TypeScript cannot validate HTTP input, and why a health endpoint returning 200 does not prove database readiness. Inspect package.json, next.config.ts, lib/env and the CI workflow.

## Follow a request

[`next.config.ts`](../../next.config.ts) enables Cache Components and Partial Prefetching. Static shell markup can arrive before request-dependent content. For example, the board page renders its async `BoardContent` inside a Suspense boundary with `EditorSkeleton`; `await io()` marks the request-dependent work. The inner component reads the current session and loads the board. This keeps personalized data outside a shared static shell.

The [health handler](../../app/api/health/route.ts) returns a constant JSON response. It tells a caller Next.js can serve a request. Database readiness is a separate question because the handler never queries a database. The [CI workflow](../../.github/workflows/ci.yml) exercises quality checks and the build as separate jobs and supplies public Supabase variables to the build.
