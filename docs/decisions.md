# Architecture Decision Records

The detailed records below describe current decisions and their trade-offs. Historical notes are retained under the index.

| Decision record | Scope |
|---|---|
| [001 · Canvas synchronization and persistence](decisions/001-canvas-sync.md) | Native tldraw sync, SQLite versus snapshot persistence, room authority |
| [002 · Supabase authorization](decisions/002-supabase-authorization.md) | Verified identity, PostgreSQL RLS and role boundaries |
| [003 · Structured AI and Dagre](decisions/003-structured-ai-and-dagre.md) | Server-side generation, validation and editable graph layout |
| [004 · Testing and deferred browser E2E](decisions/004-testing-and-deferred-browser-e2e.md) | Vitest, coverage gates and deferring browser automation |

## Historical and supporting decisions

The internal labels in this section are retained from the earlier milestone notes. File numbers above identify the expanded records.

## ADR-001: Use Next.js as a Full-Stack Framework

**Status:** Accepted

**Context:** The application requires a frontend, backend APIs, authentication integration and server-side AI processing.

**Decision:** Use Next.js App Router with TypeScript for both frontend and backend functionality.

**Alternatives considered:**
- React with Express.
- React with FastAPI.
- Separate frontend and backend services.

**Consequences:**
- Reduced infrastructure complexity.
- Shared TypeScript types across application layers.
- Frontend and backend initially share a deployment lifecycle.
- Server and client boundaries must be managed carefully.

## ADR-002: Use Cloud-Hosted Supabase

**Status:** Accepted

**Context:** The application requires PostgreSQL, authentication, authorization and private object storage. Canvas realtime uses the separately documented native tldraw protocol.

**Decision:** Use cloud-hosted Supabase exclusively. Do not maintain a local Supabase stack.

**Consequences:**
- Reduced local infrastructure requirements.
- Simplified developer setup.
- Database-related features require internet connectivity.
- SQL migrations and database policies must be version-controlled.
- Development and production environments should be isolated before production usage.

## ADR-003: Use Google Gemini for AI Features

**Status:** Accepted

**Decision:** Use Google Gemini for AI-powered diagram generation, brainstorming and summarization.

**Consequences:**
- AI requests must be processed server-side.
- API credentials must never be exposed to the browser.
- Generated responses must be validated before being used by the application.
- External API availability, latency and quotas must be considered.

## ADR-004: Use PostCSS for Tailwind CSS Integration

**Status:** Accepted

**Context:** The dedicated Tailwind Turbopack loader produced a module resolution error despite the required package files being present.

**Decision:** Replace the dedicated loader with the Tailwind CSS PostCSS integration while retaining Turbopack.

**Consequences:**
- The production build and development server operate successfully.
- The application uses the conventional PostCSS configuration.
- The precise underlying cause of the original loader failure remains unconfirmed.

## ADR-005: Pin the Development Runtime

**Status:** Accepted

**Decision:** Use Node.js 22.23.1, npm 10.9.8, a committed package-lock.json and npm ci for reproducible dependency installation.

**Consequences:**
- Reduced environment inconsistencies.
- Dependency upgrades must be intentional.
- Runtime versions must be maintained as security updates become available.

## ADR-006: Use Multi-Stage Docker Builds

**Status:** Historical. The current checkout uses native Node processes and has no Docker or standalone-output configuration.

**Original decision:** Containerize the application using Next.js standalone output, multi-stage Docker builds and a non-root runtime user.

**Consequences:**
- Smaller production images compared with copying the complete development environment.
- Separation of dependency installation, compilation and execution.
- Public Next.js environment variables must be supplied during the build.
- Private credentials must be supplied at runtime.

## ADR-007: Validate Environment Configuration with Zod

**Status:** Accepted

**Decision:** Maintain separate client-side and server-side environment validation modules using Zod.

**Consequences:**
- Invalid configuration can be detected when validation is invoked.
- Public and private environment variables remain logically separated.
- Server-only credentials must not be imported into client components.

## ADR-008: Use Milestone-Based Development

**Status:** Accepted

**Decision:** Implement the application incrementally through milestones, with verification, documentation and version control at each stage.

**Consequences:**
- Smaller and more manageable implementation phases.
- Architectural problems can be identified earlier.
- Each milestone must have explicit completion criteria.

## Canvas and persistence

- [Canvas synchronization and persistence (M2 Step 2)](decisions/001-canvas-sync.md)

## ADR-009 · Use Dagre for directed flowchart layout

**Status** Accepted for M3 Step 2.

Gemini returns semantic graph data. The server validates the payload with Zod and returns it without editing the board. A separate TypeScript adapter uses the pinned Dagre package for deterministic top-to-bottom layout. A named multigraph preserves parallel labeled edges. Dagre handles ranking, cycle breaking, crossing reduction and node placement, avoiding a custom layout engine.

The tldraw adapter translates Dagre boxes into page coordinates and uses Dagre routing hints to choose anchors and feedback sides. Aligned paths use the native arc shape with zero bend, and turns use native elbow arrows. The preview uses the same connector planner and approximates the SDK router. Dense branches, long feedback paths and parallel edges can still cross or share portions of a route. This keeps shapes, labels and connectors editable and gives the entire insertion one undo step.

## ADR-010 · Use PostgreSQL for AI admission

The application already needs PostgreSQL. A per-user advisory transaction lock makes quota checks and insert atomic. A lease separates active concurrency from historical quota. A process-local map loses state on restart and cannot coordinate multiple web instances. Redis would add a dependency and another operating boundary. A database outage therefore blocks AI admission; canvas sync uses its own document path.

## ADR-011 · Publish thumbnails as derived data

A private Storage bucket keeps image bytes out of board rows. Versioned paths and a compare-and-swap publish both theme variants using the same metadata columns. Reusing one fixed object key would complicate cache invalidation and let stale uploads overwrite newer bytes. Separate immutable paths require cleanup, and signed reads expire. Canvas editing continues if the preview pipeline fails.

## ADR-012 · Separate ownership from membership

Ownership stays in `boards.owner_id`. Membership adds one row per board and user, with editor/viewer authority and foreign-key cleanup. The alternative of storing owners in the membership table would introduce two sources of truth or require rewriting owner-only operations and backfilling every board. The migration rejects redundant owner rows and makes ownership immutable.

Board SELECT can see owner or member rows. A narrow private membership predicate breaks RLS recursion. M4 Step 3 coordinates current membership checks across ticket issuance, WebSocket admission, AI quota attribution and thumbnail access. See the [permission matrix](security.md#m4-permissions).
