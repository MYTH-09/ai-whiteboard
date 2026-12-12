# Database and persistence

```mermaid
erDiagram
    AUTH_USERS ||--o{ BOARDS : owns
    AUTH_USERS ||--o{ AI_REQUESTS : makes
    AUTH_USERS {
        uuid id PK
    }
    BOARDS {
        uuid id PK
        uuid owner_id FK
        text title
        timestamptz created_at
        timestamptz updated_at
        text thumbnail_path
        uuid thumbnail_version
    }
    AI_REQUESTS {
        uuid id PK
        uuid user_id FK
        timestamptz started_at
        timestamptz lease_until
    }
```

## PostgreSQL

`auth.users` is Supabase-managed. Both foreign keys in the diagram cascade on user deletion. `public.boards` defaults to a generated UUID, title `Untitled Board`, and current timestamps. Its title check requires 1–100 characters after trimming. The `boards_owner_updated_at_idx` index supports the owner dashboard. The `boards_set_updated_at` trigger calls `public.set_updated_at()` on each update, including successful thumbnail publication or clearing.

RLS policies `boards_select_own`, `boards_insert_own`, `boards_update_own`, and `boards_delete_own` compare `owner_id` with `auth.uid()`. Authenticated column grants permit inserts of `owner_id,title` and updates of `title` only. The generated public schema lives in [types/database.ts](../types/database.ts).

`private.ai_requests` records admissions and has an index on `(user_id, started_at)`. Only the service role can execute the security-definer RPCs `public.acquire_ai_request` and `public.release_ai_request`. A transaction-scoped advisory lock serializes admission for each user. Acquisition prunes that user's entries at least 24 hours old, checks both rolling windows and active leases, then inserts a row or returns null. Release clears `lease_until` and keeps the request in the quota count. Expiry handles abandoned requests. Pruning is per user on admission.

| Migration | Purpose |
|---|---|
| [20261211235159_create_boards.sql](../supabase/migrations/20261211235159_create_boards.sql) | Boards, constraint, index, timestamp trigger, RLS enabled |
| [20261212000838_add_board_rls_policies.sql](../supabase/migrations/20261212000838_add_board_rls_policies.sql) | Owner policies and column grants |
| [20261212220000_add_board_thumbnails.sql](../supabase/migrations/20261212220000_add_board_thumbnails.sql) | Nullable thumbnail columns, path constraint, bucket and read policy |
| [20261212230000_add_ai_rate_limits.sql](../supabase/migrations/20261212230000_add_ai_rate_limits.sql) | Private admission state and RPCs |

## Storage and SQLite

The private `board-thumbnails` bucket allows PNG and WebP up to 1 MiB per object. The light object path is `<board UUID>/<version UUID>.<ext>` and the derived dark sibling ends in `.dark.<ext>`. Only the current primary path passes the owner Storage SELECT policy. The server signs that path with the user's client, then signs the corresponding dark sibling with the privileged client. URLs expire after 120 seconds. Legacy primary-only previews remain supported. Authenticated clients have no direct writes to thumbnail metadata or objects.

`sync-server/rooms.ts` opens `<board UUID>.sqlite` under `SYNC_DATA_DIR` with `DatabaseSync`, `NodeSqliteWrapper`, and `SQLiteSyncStorage`. This is the authoritative canvas document and sync metadata. PostgreSQL ownership gates access even if a file remains on disk. Use a consistent SQLite backup procedure that accounts for journal/WAL state. Keep the data directory across restarts and outside Git. Neither thumbnails nor browser memory are document backups.

M4 membership is prospective. This schema contains no membership table. See [roadmap](roadmap.md).
