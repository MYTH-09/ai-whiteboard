# AI Whiteboard

An AI-powered collaborative whiteboard designed to help individuals and teams visualize ideas, generate diagrams, brainstorm and collaborate in real time.

**Status:** Under active development.

## Planned Features

- Infinite canvas with drawing and diagramming tools.
- AI-powered text-to-flowchart generation.
- AI-assisted brainstorming using sticky notes.
- Board summarization.
- User authentication and board management.
- Persistent whiteboards.
- Role-based board sharing.
- Real-time collaboration.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js, React, TypeScript |
| Styling | Tailwind CSS |
| Canvas | tldraw (planned) |
| Backend | Next.js Route Handlers |
| Database | Supabase PostgreSQL |
| Authentication | Supabase Auth |
| Realtime | Supabase Realtime (planned) |
| AI | Google Gemini |
| Validation | Zod |
| Containerization | Docker, Docker Compose |
| Deployment | Vercel (planned) |

## Prerequisites

For native development:

- Node.js 22.23.1
- npm 10.9.8
- Git

For containerized execution:

- Docker
- Docker Compose

A cloud-hosted Supabase project is required for database and authentication features. A Gemini API key will be required for AI features.

## Getting Started

Clone the repository and navigate to the project directory.

Create your environment configuration:

```bash
cp .env.example .env.local
```

Populate the required environment variables in `.env.local`.

### Option 1: Native Development

```bash
nvm use
npm ci
npm run dev
```

### Option 2: Docker

```bash
docker compose --env-file .env.local up -d --build
```

Open http://localhost:3000.

## Quality Checks

```bash
npm run lint
npm run typecheck
npm run check
npm run build
```

## Health Check

```bash
curl http://localhost:3000/api/health
```

Expected response:

```json
{"status":"ok","service":"ai-whiteboard"}
```

## Documentation

- [Project Overview](docs/overview.md)
- [Architecture](docs/architecture.md)
- [Development Guide](docs/development.md)
- [Command Reference](docs/commands.md)
- [Database Design](docs/database.md)
- [API Reference](docs/api.md)
- [Architecture Decisions](docs/decisions.md)
- [Roadmap](docs/roadmap.md)
- [Testing](docs/testing.md)
- [Security](docs/security.md)

## Development Approach

The project is developed incrementally through milestone-based implementation, with an emphasis on maintainability, reproducibility, security and engineering fundamentals.

See the [roadmap](docs/roadmap.md) for implementation progress.