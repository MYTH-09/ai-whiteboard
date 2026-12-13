# Project roadmap

| Milestone | Status | Scope |
|---|---|---|
| M0 · Foundation | Implemented | Pinned runtime and lockfile, App Router, environment split, health route, Vitest, CI. Public deployment remains M7 work. |
| M1 · Auth and boards | Implemented | Supabase email/password and confirmation, cookie sessions, owner-only board CRUD, dashboard, RLS and column grants. |
| M2 · Canvas | Implemented | Native editor, owner sessions over WebSocket, durable SQLite, deletion coordination, private theme-aware thumbnails. |
| M3 · AI | Implemented | Gemini structured output, rate limiting, Dagre, brainstorming, semantic summary, responsive assistant, native elbow arrows and handwriting notes. |
| M4 · Sharing | Implemented | Membership, exact email lookup, sharing dialog, shared dashboard, native viewer sessions, active revocation, role-aware AI and private thumbnails. |
| M5 · Collaboration | Feature complete | Native synchronization, presence, collaborator list, cursors and follow. Application-specific concurrency and recovery verification moves to M6. |
| M6 · Reliability | Complete for current scope | Vitest coverage, CI verification, engineering review and targeted hardening. Automated browser E2E, larger-scale concurrency and deployment recovery drills are deferred. |
| M7 · Release | Planned | Licensing clearance, production environment separation, persistent WebSocket/SQLite hosting, backups, deployment/rollback verification, demo and release. |

The [M4 permission matrix](security.md#m4-permissions) defines owners, editors, and viewers. M5 uses the native tldraw synchronization protocol. Future verification includes larger-scale competing edits, late join, reconnect, sync restart, and unacknowledged edits. Public deployment remains conditional on tldraw licensing approval.
