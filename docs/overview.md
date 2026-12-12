# AI Whiteboard — M0–M3 checkpoint

## Purpose
A browser-based infinite whiteboard that turns natural language into editable flowcharts and sticky notes, and summarizes current-page text and relationships. The project is a learning-oriented full-stack engineering build.

## Current capabilities
- Email/password authentication, confirmation, persistent sessions and owner-only board CRUD.
- Native tldraw drawing, shapes, notes, text, arrows, undo/redo and navigation.
- Authenticated WebSocket synchronization between sessions of the same owner; SQLite document persistence across restarts.
- Private light/dark board thumbnails; theme-aware dashboard.
- Gemini structured generation, validated flowcharts, brainstorming and semantic summaries.
- Desktop AI panel opens by default; mobile sheet starts closed. Explicit insertion, native elbow connectors and handwritten notes.

## Stack
Next.js App Router, TypeScript, React, Tailwind, shadcn/Base UI, Supabase Auth/PostgreSQL/Storage, tldraw 5.7.0 and native sync, Node SQLite, Gemini gemini-3.1-flash-lite, Zod, Dagre 3.1.5, Vitest and GitHub Actions.

## Boundaries
Different-user sharing, role enforcement and presence verification belong to M4/M5. No public links, offline mode, version history, user asset uploads or public deployment yet. Public deployment depends on tldraw licensing and persistent WebSocket hosting.

## Verification record

The final refinement reported 143 passing tests, lint/typecheck, and a mocked browser smoke. The last production build was reported at the earlier AI interface checkpoint. See [testing](testing.md) for the evidence and coverage boundaries.
