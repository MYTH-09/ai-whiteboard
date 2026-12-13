# Project roadmap

| Milestone | Status | Scope |
|---|---|---|
| M0 · Foundation | Implemented | Pinned runtime and lockfile, App Router, environment split, health route, Vitest, CI. Public deployment remains M7 work. |
| M1 · Auth and boards | Implemented | Supabase email/password and confirmation, cookie sessions, owner-only board CRUD, dashboard, RLS and column grants. |
| M2 · Canvas | Implemented | Native editor, owner sessions over WebSocket, durable SQLite, deletion coordination, private theme-aware thumbnails. |
| M3 · AI | Implemented | Gemini structured output, rate limiting, Dagre, brainstorming, semantic summary, responsive assistant, native elbow arrows and handwriting notes. |
| M4 · Sharing | Implemented | Membership, exact email lookup, sharing dialog, shared dashboard, native viewer sessions, active revocation, role-aware AI and private thumbnails. |
| M5 · Collaboration | Feature complete | Native synchronization, presence, collaborator list, cursors and follow. Application-specific concurrency and recovery verification moves to M6. |
| M6 · Reliability | Step 1 implemented, remote CI verification pending | Coverage floors, isolated Playwright workflows and CI integration. Failure recovery and broader concurrency belong to Step 2. Performance and security audit belong to Step 3. |
| M7 · Release | Planned | Licensing clearance, production environment separation, persistent WebSocket/SQLite hosting, backups, deployment/rollback verification, demo and release. |

The [M4 permission matrix](security.md#m4-permissions) defines owners, editors, and viewers. M5 uses the native tldraw synchronization protocol. M6 owns remaining application verification for competing edits, late join and reconnect, permission changes during reconnect, sync restart, and unacknowledged edits. Public deployment remains conditional on tldraw licensing approval.
