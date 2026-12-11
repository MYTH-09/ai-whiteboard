# Project Roadmap

## M0 — Foundation

**Status:** In progress

- [x] Development environment verification
- [x] Next.js initialization
- [x] Dependency and runtime configuration
- [x] GitHub repository setup
- [x] Environment configuration and health endpoint
- [x] Docker and Docker Compose
- [ ] Project documentation
- [ ] Testing foundation and CI
- [ ] Initial deployment
- [ ] Milestone verification and release

## M1 — Authentication and Board Management

**Status:** Planned

- Configure cloud-hosted Supabase.
- Establish version-controlled database migrations.
- Implement authentication and session management.
- Implement board creation, retrieval, updates and deletion.
- Configure initial Row Level Security policies.
- Implement dashboard and board navigation.
- Test authentication and board ownership.

## M2 — Canvas and Persistence

**Status:** Planned

- Verify tldraw licensing and compatibility.
- Integrate the whiteboard canvas.
- Implement drawing and diagramming functionality.
- Implement board serialization and persistence.
- Implement board loading and autosave.
- Handle persistence failures.

## M3 — AI Engine

**Status:** Planned

- Configure the Gemini integration.
- Define structured AI response schemas.
- Implement text-to-flowchart generation.
- Implement deterministic diagram layout.
- Convert generated diagrams into canvas shapes.
- Implement brainstorming and sticky-note generation.
- Implement board summarization.
- Handle invalid AI responses and external API failures.

## M4 — Sharing and Authorization

**Status:** Planned

- Implement board sharing.
- Introduce owner, editor and viewer roles.
- Enforce authorization through server-side checks and RLS.
- Implement access management.
- Test unauthorized access attempts.

## M5 — Real-Time Collaboration

**Status:** Planned

- Evaluate and finalize the synchronization strategy.
- Implement collaborative editing.
- Implement presence and cursor synchronization.
- Handle concurrent changes.
- Handle reconnections and late-joining users.
- Verify consistency across multiple clients.

## M6 — Reliability and Testing

**Status:** Planned

- Expand unit and integration tests.
- Implement end-to-end tests.
- Test concurrent operations.
- Test external service failures.
- Introduce rate limiting where required.
- Improve observability and error handling.
- Perform security and performance reviews.

## M7 — Production and Release

**Status:** Planned

- Configure production deployment.
- Separate development and production environments.
- Complete production security checks.
- Verify deployment and rollback procedures.
- Finalize documentation.
- Record a demonstration video.
- Prepare project-specific interview questions.
- Publish the initial stable release.