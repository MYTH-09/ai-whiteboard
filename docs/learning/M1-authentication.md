# M1 — Authentication and board management

Authentication answers who the user is; authorization answers what that user may do. Supabase Auth manages user identities, password handling and sessions. Email confirmation verifies mailbox control. PKCE binds the authorization code exchange to the browser that initiated the flow; a different browser may require manual login. Cookies carry session information, and the proxy refreshes it. A server-side getUser check is distinct from reading JWT claims; a proxy redirect is not a sufficient authorization boundary.

## Board CRUD
Repository functions authenticate and scope board queries to owner. Server actions validate FormData using Zod, map errors and revalidate affected pages. UUIDs identify boards but are not secrets. RLS checks each row against auth.uid(), so a malicious direct client cannot bypass application filters. WITH CHECK protects inserted/updated rows; USING controls visible/target rows. Column grants prevent updating ownership or timestamps. Database constraints protect data even when application validation is bypassed.

## Example attack
Alice guesses Bob's board UUID and calls the API directly. The server owner check denies it; even a direct authenticated Supabase query sees no Bob row under RLS. A malicious owner_id update is denied by grants/policy. Test both positive and negative cases; absence of a visible UI button proves nothing.

## UI
Auth forms use pending states, field errors and generic failure messages. Dashboard supports create/rename/delete, empty/loading/error states and theme selection. Server-rendered board routes verify access before rendering editor. Cache Components require care around request-time work and Suspense; inspect existing io() usage rather than blindly caching private data.

## Practice
Trace login to dashboard, then board creation from form to database. Explain PKCE, cookie refresh, RLS USING versus WITH CHECK, and why a service-role key must never be exposed.

## Trace authentication and ownership

[`signUp`, `signIn`, and `signOut`](../../app/%28auth%29/actions.ts) use the Supabase server client. The [confirmation route](../../app/auth/confirm/route.ts) exchanges the PKCE code for a session. The [proxy](../../proxy.ts) delegates cookie refresh to [lib/supabase/proxy.ts](../../lib/supabase/proxy.ts). Board reads still verify the user and authorize the query through [getBoard](../../lib/boards/repository.ts) and [requireBoardAccess](../../lib/boards/authorization.ts). Think of a cookie as evidence for the current user and the current role lookup as a separate permission decision.

```sql
-- From the owner policy
USING (owner_id = (SELECT auth.uid()))
```

This condition filters existing rows. An insert needs `WITH CHECK`, since the row does not exist yet. An update needs permission to target the old row and permission for the proposed new row. The database also blocks writes to `owner_id` on update with a column grant. RLS and grants cover different parts of the same operation.
