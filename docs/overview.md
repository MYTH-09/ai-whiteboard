# Project overview

AI Whiteboard helps individuals and small teams turn rough ideas into editable visual work. A process description can become a flowchart, a brainstorming prompt can become editable sticky notes, and a colleague can summarize supported text and connections on a page. The project also serves as a learning-oriented full-stack implementation covering auth, synchronization, persistence and controlled AI calls.

## People and workflows

| User | Typical workflow |
|---|---|
| Individual planner or learner | Create a board, sketch a process, generate a diagram and revise it in place. |
| Owner | Create, rename and delete boards. Share by exact registered email and adjust membership. Use all editing and AI tools. |
| Editor | Open shared boards, edit the canvas, insert generated content and request summaries. |
| Viewer | Open shared boards, navigate, follow collaborators and request summaries. The room enforces read-only document access. |

The dashboard groups owned and shared boards, shows shared roles, and displays authorized theme-aware previews. The owner retains management controls even after adding members.

## Requirements and implementation

| Area | Implemented behavior |
|---|---|
| Accounts | Email/password signup and login, optional confirmation per Supabase configuration, session refresh and logout |
| Boards | Owner-only create, rename and delete, with private dashboard discovery and guarded board routes |
| Editor | Native drawing, shapes, notes, text, arrows with bindings, undo/redo and theme-aware editor layout |
| Collaboration | Signed board tickets, current role checks, active revocation, native cursors, selection presence, viewport follow and unique-user roster |
| Persistence | SQLite-backed canvas, PostgreSQL board metadata/membership, private previews in Supabase Storage |
| AI | Preview and insert editable flowcharts or sticky notes, or generate a copyable current-page summary |
| Operations | Native Node development, separate web and sync processes, repeatable npm install, CI and local regression coverage |

Non-functional goals include independent authorization at the application, database and room boundaries, reproducible builds, responsive optimistic editing, bounded AI usage, and graceful operation when preview generation fails. There are no measured performance or availability targets in this checkpoint.

## Scope evolution and maturity

The original foundation planned for deployment early and recorded a Docker alternative. The current checkout uses pinned native Node/npm and hosted Supabase for application development. Durable native synchronization arrived with the canvas milestone, replacing the idea of temporary snapshot autosave. Sharing and collaboration then extended that same room architecture. The browser E2E experiment was removed after CI reliability issues, with automated browser coverage deferred.

M0–M6 are implemented for this scope. The production build and repository CI succeeded at the M6 checkpoint. Public deployment, licensing clearance, release, demo recording and the final interview preparation pass are pending. Public links, anonymous access, account profiles, email invitations, comments, user file uploads, version history, full offline recovery and horizontal room scaling are outside the implemented scope. [Verification](testing.md) · [Roadmap](roadmap.md)
