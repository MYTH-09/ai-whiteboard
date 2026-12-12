import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { expect, it } from "vitest";

it("enforces the membership, board, and thumbnail policies under database roles", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE ROLE anon;
      CREATE ROLE authenticated;
      CREATE ROLE service_role;
      CREATE SCHEMA auth;
      CREATE TABLE auth.users (id uuid PRIMARY KEY, email text);
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
        SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid
      $$;
      GRANT USAGE ON SCHEMA auth TO authenticated, anon;
      CREATE SCHEMA storage;
      CREATE TABLE storage.buckets (
        id text PRIMARY KEY, name text, public boolean, file_size_limit integer, allowed_mime_types text[]
      );
      CREATE TABLE storage.objects (bucket_id text REFERENCES storage.buckets(id), name text);
      ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
      GRANT USAGE ON SCHEMA storage TO authenticated;
      GRANT SELECT ON storage.objects TO authenticated;
    `);
    for (const migration of [
      "20261211235159_create_boards",
      "20261212000838_add_board_rls_policies",
      "20261212220000_add_board_thumbnails",
      "20261212230000_add_ai_rate_limits",
      "20261213000000_add_board_members",
      "20261213010000_add_board_member_directory",
    ]) {
      await db.exec(readFileSync(`supabase/migrations/${migration}.sql`, "utf8"));
    }

    await db.exec(readFileSync("supabase/tests/board_members_rls.sql", "utf8"));
    await db.exec(readFileSync("supabase/tests/board_member_directory.sql", "utf8"));
    await db.exec(readFileSync("supabase/migrations/20261213020000_enforce_shared_board_access.sql", "utf8"));
    await db.exec(readFileSync("supabase/tests/shared_board_access.sql", "utf8"));
    expect((await db.query("SELECT id FROM public.boards")).rows).toEqual([]);
    expect((await db.query("SELECT id FROM auth.users")).rows).toEqual([]);
    expect((await db.query("SELECT name FROM storage.objects")).rows).toEqual([]);
  } finally {
    await db.close();
  }
}, 20_000);
