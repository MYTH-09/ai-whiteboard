# AI Whiteboard

A shared, infinite canvas for mapping workflows, collecting ideas and summarizing a board. Describe a process in plain language, preview an AI-generated flowchart, then insert shapes and arrows you can move, edit and undo with the rest of the board.

Whiteboard sketches are quick to start but can take time to turn into workable diagrams. This project brings drafting and editing into the same workspace, where collaborators can refine generated content over a live connection.

## Product showcase · AI flowcharts

![Dark-mode whiteboard showing a branching order-processing flowchart on the canvas and its AI Assistant preview alongside it](docs/screenshots/ai-flowchart.png)

A plain-language prompt becomes an editable order-processing diagram with bound arrows and labeled decision branches.

**Status** · M0–M6 complete for the current scope. Public deployment, licensing clearance and release are pending.

## Features

- **Editable whiteboard** with drawing, notes, text, shape bindings, undo/redo and light, dark and system themes.
- **Live collaboration** with named cursors, selection presence, follow mode and one collaborator entry per user across multiple tabs.
- **AI assistant** for editable flowcharts and brainstorming notes, plus copyable summaries of supported text and connections on the current page.
- **Private sharing** for registered users. Owners manage access, editors can edit and generate content, and viewers can navigate and request summaries.
- **Persistent boards** with private dashboard previews in light and dark variants.

## Screenshots

### Landing page

![Dark-mode landing page with sign-in and get-started links above an illustrated whiteboard](docs/screenshots/landing.png)

The public entry point introduces the workspace and offers sign-in and account creation.

### Board dashboard

![Dark-mode dashboard with separate owned and shared board sections, thumbnail previews, and an Editor role badge](docs/screenshots/dashboard.png)

Owned and shared boards appear separately, with canvas thumbnails and a role badge on the shared board.

### AI brainstorming

![Nine colorful sticky notes on the dark canvas beside the AI Assistant’s brainstorm results](docs/screenshots/ai-brainstorming.png)

Generated ideas appear as editable sticky notes after insertion.

### Live collaboration

![Two browser sessions showing the same dark-mode whiteboard side by side, with collaborator cursors and a selected shape](docs/screenshots/collaboration.png)

Two sessions share the same canvas while each keeps its own view and selection.

## Architecture

```mermaid
flowchart LR
    Browser["Browser · tldraw and AI assistant"] -->|HTTP and Server Actions| Next["Next.js App Router"]
    Next --> Auth["Supabase Auth"]
    Next --> PG[("PostgreSQL · boards, memberships and quotas")]
    Next --> Storage[("Private Storage · thumbnails")]
    Next --> Gemini["Gemini · structured generation"]
    Browser <-->|WebSocket with board ticket| Sync["Node.js · tldraw sync"]
    Sync -->|Check current access| PG
    Sync --> SQLite[("SQLite · canvas document per board")]
    Next -->|Private deletion and member invalidation| Sync
```

| Layer | Why it is used |
|---|---|
| Next.js App Router, React, TypeScript | Server-rendered account and board boundaries with an interactive client editor |
| tldraw and native sync 5.7.0 | Editor tools, incremental synchronization, optimistic editing and presence on one protocol |
| Supabase Auth, PostgreSQL and Storage | Verified sessions, relational permissions and private thumbnail objects |
| Node 22 SQLite | Durable native sync storage with one authoritative process for a board |
| Gemini, Zod and Dagre | Generate semantic graphs, validate the response and lay it out deterministically before native insertion |
| Tailwind, Base UI and shadcn components | Responsive, theme-aware app controls |
| Vitest, PGlite and GitHub Actions | Exercise application code, SQL policies and WebSocket behavior before the production build |

The browser requests a short-lived ticket and connects to the board room. The sync service rechecks membership and applies native viewer read-only permissions. tldraw handles optimistic edits and rebasing. PostgreSQL owns board access and metadata, SQLite owns the canvas document, and thumbnails are derived previews. [System design](docs/architecture.md) · [Security model](docs/security.md)

For flowcharts, Gemini returns a title, nodes and edges. The application validates the graph before Dagre positions it. Explicit insertion creates native shapes with bound arrows as one undoable operation. Brainstorming inserts native sticky notes. Summarization leaves the canvas unchanged. [AI contracts](docs/api.md#ai-input-and-output)

## Run locally

Use Git, Node **22.23.1**, npm **10.9.8**, and a development Supabase project.

```bash
git clone https://github.com/MYTH-09/ai-whiteboard.git
cd ai-whiteboard
nvm install
nvm use
npm ci
cp -n .env.example .env.local
```

Configure the public app and Supabase values, then set the server-only Supabase key and the shared sync ticket secret. Configure Supabase Auth and review/apply the migrations to your development project. Set the Gemini key and model if you plan to use AI. [Setup and environment reference](docs/development.md)

```bash
npm run dev:all
```

Open <http://localhost:3000>. The sync service listens on port **3001** by default. Keep its `.sync-data` directory across restarts.

## Verification

The M6 checkpoint recorded **184 passing Vitest tests**, a successful local production build and zero known dependency vulnerabilities from that audit. Recorded coverage was **59.58% statements**, **53.84% branches**, **52.36% functions** and **61.92% lines**. GitHub Actions passed both quality and production build jobs on the M6 hardening commit. [Testing strategy](docs/testing.md) · [Passing CI run](https://github.com/MYTH-09/ai-whiteboard/actions/runs/49071754651)

## Documentation

- [Overview and scope](docs/overview.md) · [Roadmap](docs/roadmap.md) · [Architecture decisions](docs/decisions.md)
- [Architecture](docs/architecture.md) · [Database and persistence](docs/database.md) · [API and actions](docs/api.md) · [Security](docs/security.md)
- [Development](docs/development.md) · [Commands](docs/commands.md) · [Testing](docs/testing.md) · [Troubleshooting](docs/troubleshooting.md)
- [Learning notes](docs/learning/README.md) · [Existing interview questions](docs/interview-questions.md)

## Limits and future work

Sharing requires a registered account. Reloading a disconnected tab can lose edits the server has yet to receive. The sync topology has no active-active failover. Summaries cover supported current-page text and relationships. Public links, asset uploads, comments and automated browser E2E are outside the current scope.

Future work includes sustained browser automation, connection budgets, consistent backups and restore drills, thumbnail orphan cleanup, stronger offline recovery and a room-routing design for horizontal scaling. Public or commercial deployment remains subject to the project owner’s licensing review, including applicable tldraw terms. [Roadmap](docs/roadmap.md)
