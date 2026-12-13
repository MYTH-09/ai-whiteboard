# M1 — Authentication and board management

Authentication answers who the user is; authorization answers what that user may do. Supabase Auth manages user identities, password handling and sessions. Email confirmation verifies mailbox control. PKCE binds the authorization code exchange to the browser that initiated the flow; a different browser may require manual login. Cookies carry session information, and the proxy refreshes it. A server-side getUser check is distinct from reading JWT claims; a proxy redirect is not a sufficient authorization boundary.

## Board CRUD
Repository functions authenticate the requester. Board reads now use membership-aware RLS. Rename and delete remain owner-scoped. Server actions validate FormData using Zod, map errors and revalidate affected pages. UUIDs identify boards but are not secrets. RLS checks each row against auth.uid(), so a malicious direct client cannot bypass application filters. WITH CHECK protects inserted/updated rows; USING controls visible/target rows. Column grants prevent updating ownership or timestamps. Database constraints protect data even when application validation is bypassed.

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

## A first login, step by step

1. Signup validates the submitted email and password before asking Supabase Auth to create the account. When email confirmation is required, the browser that started the flow has the PKCE verifier.
2. The link takes the user through confirmation. Our callback reads the authorization code and calls the SDK to exchange it. The proof verifier ties that exchange to the original client. A callback without a usable code or verifier follows the login error path.
3. The app sets session cookies through the Supabase server client. Ordinary password login also goes through Supabase Auth. On later protected requests, the proxy refreshes the session when needed and carries updated cookies forward.
4. Server code verifies the request identity and reads the board through current RLS. A valid session cookie alone grants no rights to a guessed UUID. Logout ends this app's current authenticated session flow and redirects to login.

The confirmation route derives the redirect from a configured app URL and checks the exchange result before selecting the dashboard. This excerpt shows the success condition. [Confirmation route](../../app/auth/confirm/route.ts)

```ts
const { error } =
  await supabase.auth.exchangeCodeForSession(code);

if (!error) {
  destination = successUrl;
}
```

## A board write, step by step

The browser submits a server action. The action validates the form, invokes the repository, and returns a safe error or revalidates the dashboard. Creation derives the owner from the authenticated user. Rename validates the UUID and title and scopes the update to the owner. The SQL privileges and policies still apply if someone avoids the UI and calls the data API directly. The name “Server Action” refers to the framework-managed invocation mechanism. Its implementation belongs in the server and its inputs remain untrusted. [Board actions](../../app/%28workspace%29/dashboard/actions.ts) · [Repository](../../lib/boards/repository.ts)

A useful mental model is that a JWT is a signed envelope with readable claims. The signature lets a verifier test integrity and issuer authority, and expiry limits how long the credential can be used. Refresh tokens serve the separate job of obtaining new access credentials. Explain the distinction aloud before tracing where authorization queries happen.
