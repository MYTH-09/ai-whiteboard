# Database and persistence

```mermaid
erDiagram
    AUTH_USERS ||--o{ BOARDS : owns
    AUTH_USERS ||--o{ AI_REQUESTS : makes
    AUTH_USERS ||--o{ BOARD_MEMBERS : joins
    BOARDS ||--o{ BOARD_MEMBERS : grants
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
    BOARD_MEMBERS {
        uuid board_id PK,FK
        uuid user_id PK,FK
        text role
        uuid access_version
        timestamptz created_at
    }
    AI_REQUESTS {
        uuid id PK
        uuid user_id FK
        timestamptz started_at
        timestamptz lease_until
    }
```

## PostgreSQL

`auth.users` is Supabase-managed. All user foreign keys in the diagram cascade on user deletion. `public.boards` defaults to a generated UUID, title `Untitled Board`, and current timestamps. Its title check requires 1–100 characters after trimming. The `boards_owner_updated_at_idx` index supports the owner dashboard. The `boards_set_updated_at` trigger calls `public.set_updated_at()` on each update, including successful thumbnail publication or clearing.

RLS policy `boards_select_accessible` admits the owner or a current member. The existing `boards_insert_own`, `boards_update_own`, and `boards_delete_own` policies still compare `owner_id` with `auth.uid()`. Authenticated column grants permit inserts of `owner_id,title` and updates of `title` only. The generated public schema lives in [types/database.ts](../types/database.ts).

`private.ai_requests` records admissions and has an index on `(user_id, started_at)`. Only the service role can execute the security-definer RPCs `public.acquire_ai_request` and `public.release_ai_request`. A transaction-scoped advisory lock serializes admission for each user. Acquisition prunes that user's entries at least 24 hours old, checks both rolling windows and active leases, then inserts a row or returns null. Release clears `lease_until` and keeps the request in the quota count. Expiry handles abandoned requests. Pruning is per user on admission.

| Migration | Purpose |
|---|---|
| [20261211235159_create_boards.sql](../supabase/migrations/20261211235159_create_boards.sql) | Boards, constraint, index, timestamp trigger, RLS enabled |
| [20261212000838_add_board_rls_policies.sql](../supabase/migrations/20261212000838_add_board_rls_policies.sql) | Owner policies and column grants |
| [20261212220000_add_board_thumbnails.sql](../supabase/migrations/20261212220000_add_board_thumbnails.sql) | Nullable thumbnail columns, path constraint, bucket and read policy |
| [20261212230000_add_ai_rate_limits.sql](../supabase/migrations/20261212230000_add_ai_rate_limits.sql) | Private admission state and RPCs |
| [20261213000000_add_board_members.sql](../supabase/migrations/20261213000000_add_board_members.sql) | Membership schema, role and ownership constraints, and RLS |

## Storage and SQLite

The private `board-thumbnails` bucket allows PNG and WebP up to 1 MiB per object. The light object path is `<board UUID>/<version UUID>.<ext>` and the derived dark sibling ends in `.dark.<ext>`. Storage SELECT allows both current paths through the caller’s RLS-visible board row. The server signs both variants using the authenticated session. URLs expire after 120 seconds. Legacy primary-only previews remain supported. Authenticated clients have no direct writes to thumbnail metadata or objects.

`sync-server/rooms.ts` opens `<board UUID>.sqlite` under `SYNC_DATA_DIR` with `DatabaseSync`, `NodeSqliteWrapper`, and `SQLiteSyncStorage`. This is the authoritative canvas document and sync metadata. PostgreSQL ownership gates access even if a file remains on disk. Use a consistent SQLite backup procedure that accounts for journal/WAL state. Keep the data directory across restarts and outside Git. Neither thumbnails nor browser memory are document backups.

## Membership foundation

`public.board_members` has a composite primary key `(board_id, user_id)`, a reverse lookup index `board_members_user_id_board_id_idx` on `(user_id, board_id)`, and `created_at timestamptz NOT NULL DEFAULT now()`. Both foreign keys cascade on deletion. `role` is constrained to `editor` or `viewer`. `boards.owner_id` remains authoritative. Triggers prevent inserting an owner as a member and changing board ownership. Existing boards require no backfill.

`board_members_select_visible` permits owners to see the roster and members to see their own record. The insert, update and delete policies require board ownership. Grants restrict authenticated inserts to the two IDs and role, and updates to role alone. There is no public email/user lookup. See the [security model](security.md#m4-permissions) for the application permission matrix.

## Member directory (M4 Step 2)

[`20261213010000_add_board_member_directory.sql`](../supabase/migrations/20261213010000_add_board_member_directory.sql) adds `private.board_member_lookups(requester_id, requested_at)`, with a cascading FK to `auth.users` and a composite index for rolling-window checks. `public.lookup_board_member_email(p_board_id,p_requester_id,p_email)` returns a status and a UUID only for a unique exact normalized match. It checks the supplied board-owner pair before counting attempts, serializes per-owner admission with a transaction lock and prunes that owner's rows older than 24 hours. Both hits and misses consume quota across all boards.

`public.list_board_member_emails(p_board_id,p_requester_id)` returns only the owner and existing members of the specified board. Both RPCs are executable only by the service role and pin an empty search path. Writes to `board_members` use the authenticated session and the existing RLS policies. The composite membership primary key is the final duplicate guard.

## Shared access enforcement (M4 Step 3)

[`20261213020000_enforce_shared_board_access.sql`](../supabase/migrations/20261213020000_enforce_shared_board_access.sql) adds `board_members.access_version`, generated at insertion and rotated on role change by a private trigger. Owners cannot write that column directly through authenticated grants. A removed and re-added membership receives a fresh version even if it has the same role.

The migration replaces the thumbnail SELECT policy with `board_thumbnails_select_accessible`. It uses board SELECT RLS as its access check and matches only the current light path and exact dark sibling. Only the service role can call `publish_board_thumbnail`. The function locks the board, checks current owner or editor membership and the expected access version, then compares the thumbnail version and publishes metadata. The shared member lock serializes publication with role changes and deletion of that membership. Object uploads are staged separately and cleaned up after a rejected publish where possible.
