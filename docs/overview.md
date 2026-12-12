# AI Whiteboard — M0–M4 checkpoint

## Purpose
A browser-based infinite whiteboard that turns natural language into editable flowcharts and sticky notes, and summarizes current-page text and relationships. The project is a learning-oriented full-stack engineering build.

## Current capabilities
- Email/password authentication, confirmation, persistent sessions and owner-only board creation, renaming, deletion and member management.
- Native tldraw drawing, shapes, notes, text, arrows, undo/redo and navigation.
- Role-aware WebSocket synchronization across authorized users; SQLite document persistence across restarts.
- Private light/dark board thumbnails; theme-aware dashboard.
- Gemini structured generation, validated flowcharts, brainstorming and semantic summaries.
- Desktop AI panel opens by default; mobile sheet starts closed. Explicit insertion, native elbow connectors and handwritten notes.

## Stack
Next.js App Router, TypeScript, React, Tailwind, shadcn/Base UI, Supabase Auth/PostgreSQL/Storage, tldraw 5.7.0 and native sync, Node SQLite, Gemini gemini-3.1-flash-lite, Zod, Dagre 3.1.5, Vitest and GitHub Actions.

## Boundaries
M4 implements shared access and server-enforced roles. Broader presence and cursor verification belongs to M5. No public links, offline mode, version history, user asset uploads or public deployment yet. Public deployment depends on tldraw licensing and persistent WebSocket hosting.

## Verification record

The M4 checkpoint passed 172 automated tests, lint/typecheck, and the production build. See [testing](testing.md) for the evidence and coverage boundaries.
