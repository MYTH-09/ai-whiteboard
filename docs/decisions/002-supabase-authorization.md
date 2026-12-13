# Supabase Auth, PostgreSQL and board authorization

**Status** · Accepted and implemented. This consolidates the existing Supabase and membership decisions. The alternatives below are a retrospective comparison.

## Context and problem

A sign-in identifies a person, while a board role determines what that person is allowed to do. Board access needed to work across app requests, direct authenticated database calls and a separately hosted sync service.

## Decision and rationale

Use managed Supabase Auth for email/password and cookie-backed sessions. Use Postgres to store board ownership and memberships. Keep `boards.owner_id` authoritative, and store only editors and viewers in `board_members`. Apply RLS and column grants to ordinary access. Check roles in app code and independently during the sync upgrade because signed claims can become stale.

Retrospective alternatives include a self-hosted identity system, application checks without RLS, and a single membership table that includes owners. Managed identity reduces credential-handling work. RLS protects rows even when clients call Supabase directly. A single roster table would need a different ownership invariant and a migration of existing owner semantics.

## Trade-offs and consequences

Privileged clients require narrow functions and explicit access checks. Access changes must propagate across more than one process. The lookup directory accepts exact email only, and the current setup depends on Supabase service availability and Auth configuration. There is no public browser directory or ownership transfer.

[Board authorization](../../lib/boards/authorization.ts) · [Membership migration](../../supabase/migrations/20261213000000_add_board_members.sql) · [Directory migration](../../supabase/migrations/20261213010000_add_board_member_directory.sql) · [Security model](../security.md)
