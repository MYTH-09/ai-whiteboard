import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, expect, it } from "vitest";

const user = "550e8400-e29b-41d4-a716-446655440010";
const other = "550e8400-e29b-41d4-a716-446655440011";
let db: PGlite;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users (id uuid PRIMARY KEY);
    INSERT INTO auth.users VALUES ('${user}'), ('${other}');
  `);
  await db.exec(readFileSync("supabase/migrations/20261212230000_add_ai_rate_limits.sql", "utf8"));
}, 15_000);

afterAll(async () => { await db?.close(); });

const acquire = async (id: string, minute = 2, day = 3, lease = 45_000) =>
  (await db.query<{ id: string | null }>(
    "SELECT public.acquire_ai_request($1, $2, $3, 1, $4) AS id", [id, minute, day, lease],
  )).rows[0].id;
const release = (id: string, lease: string | null) =>
  db.query("SELECT public.release_ai_request($1, $2)", [id, lease]);

it("admits only one overlapping lease, enforces rolling limits and recovers expired leases", async () => {
  const concurrent = await Promise.all([acquire(user), acquire(user), acquire(user)]);
  expect(concurrent.filter(Boolean)).toHaveLength(1);
  const first = concurrent.find(Boolean)!;
  await release(other, first);
  expect(await acquire(user)).toBeNull();
  await release(user, first);
  const second = await acquire(user);
  expect(second).toBeTruthy();
  await release(user, second);
  expect(await acquire(user)).toBeNull();
  await db.query("UPDATE private.ai_requests SET started_at=now()-interval '2 minutes' WHERE user_id=$1", [user]);
  expect(await acquire(user, 2, 3, 1)).toBeTruthy();
  expect(await acquire(user)).toBeNull();
  expect(await acquire(user, 2, 4)).toBeTruthy();
  expect(await acquire(other)).toBeTruthy();
});

it("keeps both RPCs and the request table inaccessible to normal clients", async () => {
  await db.exec("SET ROLE authenticated");
  try {
    await expect(acquire(user)).rejects.toThrow(/permission denied/);
    await expect(release(user, user)).rejects.toThrow(/permission denied/);
    await expect(db.query("SELECT * FROM private.ai_requests")).rejects.toThrow(/permission denied/);
  } finally {
    await db.exec("RESET ROLE");
  }
});
