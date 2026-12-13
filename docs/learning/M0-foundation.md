# M0 — Foundation

## Runtime and dependency management
Node executes JavaScript outside the browser. npm resolves packages; package.json describes requirements and package-lock.json records resolved dependency versions. `npm ci` installs from the lockfile and fails when it disagrees with package.json. The local Node pin is `22.23.1` and the package manager declaration is `npm@10.9.8`. The manifest uses exact versions for runtime dependencies and ranges for a few development dependencies. The lockfile fixes the installed tree. TypeScript checks types before execution, but does not validate untrusted JSON at runtime; Zod fills that gap.

## Next.js architecture
App Router maps folders to routes. Server Components can access server-only resources; Client Components handle state, events and browser APIs. A client-only dynamic import is appropriate for tldraw because it depends on browser capabilities. Route handlers implement HTTP APIs; server actions handle form mutations. Route groups organize layouts without changing URLs. Suspense boundaries allow loading shells while dynamic work resolves.

## Configuration
NEXT_PUBLIC variables may enter browser bundles. Secrets must stay in server-only modules. Lazy environment validation prevents missing optional AI credentials from breaking unrelated pages. `.env.example` documents names without values. Tailwind uses PostCSS; the earlier incompatible loader was removed. CI runs lint, typecheck, tests and build with public configuration only.

## Practice
Explain why npm ci differs from npm install, why TypeScript cannot validate HTTP input, and why a health endpoint returning 200 does not prove database readiness. Inspect package.json, next.config.ts, lib/env and the CI workflow.

## Follow a request

[`next.config.ts`](../../next.config.ts) enables Cache Components and Partial Prefetching. Static shell markup can arrive before request-dependent content. For example, the board page renders its async `BoardContent` inside a Suspense boundary with `EditorSkeleton`; `await io()` marks the request-dependent work. The inner component reads the current session and loads the board. This keeps personalized data outside a shared static shell.

The [health handler](../../app/api/health/route.ts) returns a constant JSON response. It tells a caller Next.js can serve a request. Database readiness is a separate question because the handler never queries a database. The [CI workflow](../../.github/workflows/ci.yml) exercises quality checks and the build as separate jobs and supplies public Supabase variables to the build.

## Follow the two processes

1. The shell starts Next.js and the sync service as separate Node processes. Node is the runtime that executes their JavaScript. npm is the tool that installs packages and runs commands.
2. Next.js receives an ordinary HTTP request. An App Router segment such as `(editor)` can supply a different layout without contributing to the URL. The board page gates access before it renders the editor.
3. React can render a server-provided shell before the board finishes loading. Hydration attaches client behavior to initial output. A Client Component can ordinarily contribute to initial HTML. The explicit no-SSR dynamic import skips that initial server render for the canvas itself.
4. The hydrated canvas opens a connection to the separate sync process after obtaining a board ticket. The two systems have independent readiness and failure states.

This is the shell command behind `dev:all`. `--kill-others` prevents a one-sided development session when a process exits. [Package scripts](../../package.json)

```sh
concurrently --kill-others --names web,sync "npm run dev" "npm run sync"
```

```mermaid
flowchart LR
    S[Developer shell] --> N[Next.js web process]
    S --> W[Node sync process]
    B[Browser] -->|HTTP| N
    B -->|Board WebSocket| W
```

The public Supabase publishable key tells Supabase which project the browser is using. Authenticated user policies still decide which rows that browser can access. A Supabase secret key can bypass user RLS, and the ticket signing secret lets its holder mint server claims. Keep both server-side alongside the Gemini key. Read configuration variable names from [the example file](../../.env.example), and use the [setup guide](../development.md) for commands.

**Interview checkpoint.** Explain why `tsc` can check that a function expects a UUID string while a request still needs Zod to reject `"hello"`. Then explain why lint, type checks and runtime assertions catch different kinds of failure.
