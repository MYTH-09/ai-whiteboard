# AI Whiteboard

An infinite whiteboard with editable AI-generated flowcharts and sticky notes, plus summaries of the current page. M0–M4 are implemented. Owners can share a board with registered editors and viewers. Boards synchronize across authorized sessions, with read-only access enforced for viewers. Production deployment remains planned.

## Run locally

Use Node.js **22.23.1** and npm **10.9.8**, with Git and an approved development Supabase project. Gemini credentials are needed for AI features only.

```bash
nvm use
npm ci
cp -n .env.example .env.local
```

Fill in the development project's settings and the shared sync ticket secret, then follow the [development guide](docs/development.md) for migrations and auth redirects.

```bash
npm run dev:all
```

Open <http://localhost:3000>. The separate Node sync server listens on port 3001 by default. Keep its SQLite data directory across restarts.

## Documentation

- [Overview and scope](docs/overview.md) · [Roadmap](docs/roadmap.md)
- [Architecture](docs/architecture.md) · [Decisions](docs/decisions.md)
- [Development setup](docs/development.md) · [Command reference](docs/commands.md)
- [API](docs/api.md) · [Database and storage](docs/database.md) · [Security](docs/security.md)
- [Testing and verification](docs/testing.md)
- [Learning notes](docs/learning/README.md) · [Interview questions](docs/interview-questions.md)
