# Project roadmap

| Milestone | Status | Scope |
|---|---|---|
| M0 · Foundation | Implemented | Pinned runtime and lockfile, App Router, environment split, health route, Vitest, CI. Public deployment remains M7 work. |
| M1 · Auth and boards | Implemented | Supabase email/password and confirmation, cookie sessions, owner-only board CRUD, dashboard, RLS and column grants. |
| M2 · Canvas | Implemented | Native editor, owner sessions over WebSocket, durable SQLite, deletion coordination, private theme-aware thumbnails. |
| M3 · AI | Implemented | Gemini structured output, rate limiting, Dagre, brainstorming, semantic summary, responsive assistant, native elbow arrows and handwriting notes. |
| M4 · Sharing | Planned | Membership and role policy design, registered-user lookup, invitation/access management UX, shared dashboard, server-enforced read-only sessions and revocation. |
| M5 · Collaboration | Planned | Verify different-user concurrent editing, presence/cursors, late join, reconnect and permission changes on the existing native sync protocol. |
| M6 · Reliability | Planned | Broader integration and E2E, failure recovery, load/performance, security and concurrency regression, observability. |
| M7 · Release | Planned | Licensing clearance, production environment separation, persistent WebSocket/SQLite hosting, backups, deployment/rollback verification, demo and release. |

M4 role permissions and schema are design questions. An owner/editor/viewer model is proposed. Viewer AI access and how active sessions respond to permission changes still need decisions. Public deployment remains conditional on tldraw licensing approval.
