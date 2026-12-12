# Project roadmap

| Milestone | Status | Scope |
|---|---|---|
| M0 · Foundation | Implemented | Pinned runtime and lockfile, App Router, environment split, health route, Vitest, CI. Public deployment remains M7 work. |
| M1 · Auth and boards | Implemented | Supabase email/password and confirmation, cookie sessions, owner-only board CRUD, dashboard, RLS and column grants. |
| M2 · Canvas | Implemented | Native editor, owner sessions over WebSocket, durable SQLite, deletion coordination, private theme-aware thumbnails. |
| M3 · AI | Implemented | Gemini structured output, rate limiting, Dagre, brainstorming, semantic summary, responsive assistant, native elbow arrows and handwriting notes. |
| M4 · Sharing | Steps 1–2 implemented | Membership schema, RLS, role resolution, registered-user lookup and member management UI are in place. Shared dashboard, server-enforced read-only sessions and revocation remain planned. |
| M5 · Collaboration | Planned | Verify different-user concurrent editing, presence/cursors, late join, reconnect and permission changes on the existing native sync protocol. |
| M6 · Reliability | Planned | Broader integration and E2E, failure recovery, load/performance, security and concurrency regression, observability. |
| M7 · Release | Planned | Licensing clearance, production environment separation, persistent WebSocket/SQLite hosting, backups, deployment/rollback verification, demo and release. |

The [M4 permission matrix](security.md#m4-step-1-permissions) defines owners, editors, and viewers. Viewer summary access and other role-aware service changes still need integration. How active WebSocket sessions respond to permission changes remains part of the realtime work. Public deployment remains conditional on tldraw licensing approval.
