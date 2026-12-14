# Project roadmap

| Milestone | Status | Scope |
|---|---|---|
| M0 · Foundation | Complete | Pinned runtime and lockfile, App Router, environment split, health route, Vitest, CI. Public deployment remains M7 work. |
| M1 · Auth and boards | Complete | Supabase email/password and confirmation, cookie sessions, owner-only board CRUD, dashboard, RLS and column grants. |
| M2 · Canvas | Complete | Native editor, owner sessions over WebSocket, durable SQLite, deletion coordination, private theme-aware thumbnails. |
| M3 · AI | Complete | Gemini structured output, rate limiting, Dagre, brainstorming, semantic summary, responsive assistant, native elbow arrows and handwriting notes. |
| M4 · Sharing | Complete | Membership, exact email lookup, sharing dialog, shared dashboard, native viewer sessions, active revocation, role-aware AI and private thumbnails. |
| M5 · Collaboration | Complete | Native synchronization, presence, collaborator list, cursors and follow. Targeted application-specific review took place in M6. Broader concurrency and recovery scenarios remain future work. |
| M6 · Reliability | Complete for current scope | Vitest coverage, CI verification, engineering review and targeted hardening. Automated browser E2E, larger-scale concurrency and deployment recovery drills are deferred. |
| M7 · Release | Documentation and screenshot showcase complete | Licensing clearance, production environment separation, persistent WebSocket/SQLite hosting, backups, deployment/rollback verification, and release remain pending. Demo video is deferred. |

The [M4 permission matrix](security.md#m4-permissions) defines owners, editors, and viewers. M5 uses the native tldraw synchronization protocol. Future verification includes larger-scale competing edits, late join, reconnect, sync restart, and unacknowledged edits. Public deployment remains conditional on tldraw licensing approval.

## Release checkpoint

- **M7 documentation** · Repository documentation, expanded learning notes, and the interview guide are complete. The README showcases five dark-mode screenshots from the application. [Screenshot gallery](../README.md#screenshots)
- **Owner-managed work** · Licensing review, deployment environment and verification, release tagging, and final publication remain pending. The demo video is deferred.
- **Verified M6** · Local checks and both jobs on [CI run 49071754651](https://github.com/MYTH-09/ai-whiteboard/actions/runs/49071754651) passed for the M6 hardening commit. This verifies the repository checkpoint, with deployment readiness still unconfirmed. [Detailed results](testing.md#verified-final-m6-checkpoint)

## Future improvements

- Restore automated browser E2E once runner compatibility and reliable cold-start checks are established.
- Define connection budgets and run measured concurrency and recovery scenarios.
- Add consistent SQLite backups and restore drills, and plan an orphan thumbnail reconciliation process.
- Design board affinity and room ownership before scaling the WebSocket service horizontally.
- Evaluate stronger offline persistence and recovery for edits that have not reached the server.
