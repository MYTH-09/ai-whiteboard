# Project roadmap

| Milestone | Status | Scope |
|---|---|---|
| M0 · Foundation | Implemented | Pinned runtime and lockfile, App Router, environment split, health route, Vitest, CI. Public deployment remains M7 work. |
| M1 · Auth and boards | Implemented | Supabase email/password and confirmation, cookie sessions, owner-only board CRUD, dashboard, RLS and column grants. |
| M2 · Canvas | Implemented | Native editor, owner sessions over WebSocket, durable SQLite, deletion coordination, private theme-aware thumbnails. |
| M3 · AI | Implemented | Gemini structured output, rate limiting, Dagre, brainstorming, semantic summary, responsive assistant, native elbow arrows and handwriting notes. |
| M4 · Sharing | Implemented | Membership, exact email lookup, sharing dialog, shared dashboard, native viewer sessions, active revocation, role-aware AI and private thumbnails. |
| M5 · Collaboration | Step 1 implemented | Native presence, collaborator list, cursors and follow. Broader concurrent editing, recovery and network testing remain Step 2 work. |
| M6 · Reliability | Planned | Broader integration and E2E, failure recovery, load/performance, security and concurrency regression, observability. |
| M7 · Release | Planned | Licensing clearance, production environment separation, persistent WebSocket/SQLite hosting, backups, deployment/rollback verification, demo and release. |

The [M4 permission matrix](security.md#m4-permissions) defines owners, editors, and viewers. M5 builds on the now role-aware WebSocket protocol to verify presence, cursor behavior and broader collaboration scenarios. Public deployment remains conditional on tldraw licensing approval.
