# M4 — Sharing and authorization

## Roles and defense in depth

Authentication identifies the actor. Authorization decides which operations that actor can perform. The board owner comes from `boards.owner_id`. Other roles come from `board_members.role`. [`hasBoardPermission`](../../lib/boards/permissions.ts) is a pure capability lookup. [`requireBoardAccess`](../../lib/boards/authorization.ts) first verifies the Supabase user, then resolves their role from current database rows. Owners manage the board and roster. Editors can change content and use all AI tools. Viewers can observe changes and summarize. The UI hides actions the actor cannot use. RLS, server-side actions, and the WebSocket server enforce those boundaries independently.

## RLS and identity lookup

A board policy needs membership, while a membership policy needs board ownership. If both policy subqueries run through each other, PostgreSQL detects recursion. The private membership predicate checks only the caller’s membership and runs with the function owner’s rights. It pins its search path and is outside the API schema. Privileged lookup functions expose one exact normalized email match or the current board roster. The application verifies ownership before invoking them, and the database function checks the board-owner pair again. Rate-limit rows count hits and misses per owner, across boards. No autocomplete or directory listing is involved.

## WebSocket authorization and read-only

The app signs a short-lived authorization claim. The sync server verifies the signature and checks live ownership or membership independently. A ticket’s role and version must match. The browser-provided socket identifiers are namespaced by the verified user UUID. The native room call enforces access on the server:

```ts
room.handleSocketConnect({
  sessionId,
  socket,
  meta,
  isReadonly: access.role === "viewer",
  objectAccess: "read",
});
```

A viewer can receive document changes, pan and inspect the canvas. A raw protocol push cannot alter records through a read-only session. The SDK also tells the editor its current mode on each reconnect. Undo and toolbar availability follow that native state.

## Revocation and stale claims

A membership version is like a generation number. If Viewer becomes Editor and then Viewer again, the role name looks the same but the old ticket still fails because its version differs. When an owner removes a member or changes a role, the action updates PostgreSQL first and sends a signed internal notification. The sync service closes only the affected sessions. Changed roles reconnect with a fresh ticket. Removed members receive terminal access denial. Periodic rechecks cover direct database updates. Between a database update and a socket close, an already-connected writable session can still submit changes. The per-board queue and fast notification bound the usual delay. They do not undo already accepted edits.

## AI quotas and thumbnails

An editor working on several boards consumes their own AI quota, and a viewer summary uses the viewer’s quota. The board owner’s identity never replaces the requester when admitting an AI operation. A thumbnail has two private objects under one version. Board SELECT RLS governs both variants. A thumbnail writer stages objects, then a privileged transaction checks current edit access and performs the version comparison before publishing. Previously signed URLs can remain usable until their 120-second expiry. Thumbnail access and failures have no bearing on SQLite document durability.

## Practice

Open owner, editor and viewer browser sessions. Draw as editor and observe propagation. Downgrade the editor and identify which account reconnects. Compare a stale ticket rejection with an expired ticket rejection. Explain why publishing a thumbnail needs a second permission check after upload, and why instant revocation of an already-issued signed URL is a different problem.
