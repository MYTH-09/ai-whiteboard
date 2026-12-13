# AI Whiteboard interview practice

Use the answers as spoken examples. Replace “I” with your own account of what you did, and point to the linked code when discussing behavior. Start with the short answer, then use the follow-up to test your reasoning.

## Topics

- [Foundation and architecture](#foundation-and-architecture)
- [Authentication and board data](#authentication-and-board-data)
- [Canvas and synchronization](#canvas-and-synchronization)
- [Persistence and thumbnails](#persistence-and-thumbnails)
- [Gemini and quotas](#gemini-and-quotas)
- [Graph generation and editable insertion](#graph-generation-and-editable-insertion)
- [Brainstorming and summarization](#brainstorming-and-summarization)
- [Assistant UI](#assistant-ui)
- [Sharing and revocation](#sharing-and-revocation)
- [Presence and collaboration](#presence-and-collaboration)
- [Testing, CI and engineering review](#testing-ci-and-engineering-review)
- [System design follow-through](#system-design-follow-through)

## Foundation and architecture

[Study the implementation](learning/M0-foundation.md)

### 1. What does this project do?

I built a collaborative whiteboard with three AI workflows. People can co-edit boards, turn prompts into editable diagrams or notes, and summarize the current page. I integrated tldraw sync and focused on authorized membership, durable storage, and how generated data becomes native edits.

**Follow-up.** Which feature best demonstrates your application-owned work?

### 2. What is the difference between Node and npm?

Node runs the server JavaScript. npm installs packages and invokes scripts. Running two npm scripts starts two Node processes for the web app and sync service.

**Follow-up.** Where are the runtime and package manager versions recorded?

### 3. What does the lockfile give you?

It records resolved versions across the dependency tree. In CI I use npm ci so installation follows that tree and an inconsistent manifest fails early.

**Follow-up.** When is npm install the appropriate command?

### 4. How did you pin the environment?

The .nvmrc specifies Node 22.23.1 and package.json declares npm 10.9.8. Runtime packages use exact versions, while some development packages have ranges resolved by the lockfile.

**Follow-up.** Why can an OS runner change still break a pinned tool?

### 5. Why use Next.js App Router?

It organizes layouts, pages and HTTP handlers in one repository. I can run authentication and board reads in Server Components and still make the canvas highly interactive on the client.

**Follow-up.** What does a parenthesized route group do?

### 6. How do SSR and hydration differ?

SSR produces initial HTML on the server. Hydration connects Client Components to their browser behavior. A Client Component can be server-rendered unless we explicitly opt out for that part of the tree.

**Follow-up.** Why does the canvas use dynamic import with SSR disabled?

### 7. How do you serve a loading shell without leaking private data?

The board route puts request-time work behind Suspense. The skeleton can render while the authorized read happens inside the dynamic child. The private result belongs to the request.

**Follow-up.** What does io() signal in the board page?

### 8. What would you place in a public environment variable?

I use that space for client-facing configuration, such as the Supabase URL and publishable key. The service key, AI key, and ticket secret stay on the server.

**Follow-up.** What would happen if a service key entered the browser bundle?

### 9. Why have TypeScript, Zod and lint?

TypeScript checks code against declared types. Zod checks values when the program runs, including unknown input from a request. Lint catches code patterns that may be legal JavaScript and still undesirable.

**Follow-up.** Give an example of data TypeScript alone cannot validate.

### 10. What does the health endpoint prove?

It proves the web process can answer a simple request. The handler does not query PostgreSQL, connect a canvas, or reach Gemini, so those dependencies need separate checks.

**Follow-up.** How would you design a separate readiness probe?

## Authentication and board data

[Study the implementation](learning/M1-authentication.md)

### 11. What jobs do authentication and authorization perform?

Authentication establishes which account is calling. Authorization uses that identity and the current board role to decide whether the operation is allowed.

**Follow-up.** Why can a valid session still get a board rejection?

### 12. Why do sessions use cookies?

HTTP requests are separate. Cookies let the browser present session information across requests, while the SDK manages refresh. The app still verifies identity at the relevant server boundary.

**Follow-up.** What is the difference between access and refresh tokens?

### 13. What does a JWT signature protect?

It protects the integrity and authenticity of the claims when the verification key is trusted. The payload is readable, so I keep secrets out of it and check expiry and scope.

**Follow-up.** How would you distinguish a signed claim from an encrypted payload?

### 14. How does confirmation work?

The callback receives a code and asks Supabase to exchange it for a session. The configured app URL determines the dashboard or login redirect path.

**Follow-up.** Why might a PKCE callback fail in a different browser?

### 15. What is the proxy responsible for?

It helps refresh session cookies and provides coarse route redirects. Reads, writes and protected endpoints still verify the user and authorize the specific action.

**Follow-up.** What would a bypass of client navigation still have to pass?

### 16. Walk through creating a board.

The action validates the form and calls the repository. The repository uses the verified user as owner, PostgreSQL enforces insert invariants, and the action refreshes the dashboard.

**Follow-up.** What happens if the client includes someone else's owner ID?

### 17. Is a Server Action a REST API?

I treat it as a framework-managed server invocation used by the UI. It still validates its inputs and enforces permissions. The documented AI and ticket endpoints use explicit route handlers.

**Follow-up.** Where would you look for each kind of operation in the repo?

### 18. What does USING versus WITH CHECK mean in RLS?

USING determines which existing rows the caller can target. WITH CHECK examines a proposed row on insert or update. Column grants independently limit what fields the caller can write.

**Follow-up.** How would you enforce owner-only rename without permitting ownership transfer?

### 19. Why use a board UUID without treating it as a secret?

A UUID is a stable identifier that can be shared in a link. The route, RLS and sync service all enforce board access even if someone knows it.

**Follow-up.** How would you test a guessed board UUID?

### 20. What do database constraints add beyond application validation?

They apply to every write path, including concurrent operations and data API calls. The membership primary key, for example, makes duplicate pairs impossible to commit.

**Follow-up.** When does a foreign key cascade help?

## Canvas and synchronization

[Study the implementation](learning/M2-realtime-sync.md)

### 21. How do page coordinates differ from screen coordinates?

Page coordinates describe where a shape lives in the document. Screen pixels depend on the camera and zoom. Panning changes the projection while the document position stays stable.

**Follow-up.** Why can two tabs see different parts of the same board?

### 22. What are document, session and presence records?

Document records describe shared shapes and bindings. Session data covers the local camera and selection. Presence publishes selected live interaction fields to peers and has a shorter lifetime.

**Follow-up.** Which data goes to SQLite?

### 23. Why store native records instead of a screenshot?

A native record carries shape identity, geometry, editable text and relationships. A screenshot preserves appearance and can be a useful preview, but cannot reconstruct editor semantics.

**Follow-up.** What does an arrow binding reference?

### 24. What is a WebSocket buying you here?

After the upgrade, both sides can send messages over a persistent connection. The native SDK uses it for document and presence updates. Message transport alone does not resolve conflicting edits.

**Follow-up.** How does long polling differ?

### 25. Why one authoritative room per board?

It gives the SDK one place to accept edits and coordinate peers for a given document. Two independent rooms for the same board could accept incompatible histories.

**Follow-up.** What needs to change before scaling across hosts?

### 26. What is an optimistic edit?

The client shows my edit before the server has accepted it. It sends a diff and reconciles its speculative state when the server replies.

**Follow-up.** Why is a visible shape insufficient evidence of durability?

### 27. What happens when two people edit the same shape?

The SDK reconciles native record diffs with the authoritative room and rebases pending local work. I would inspect the specific record operations before promising a precise winner for an overlap.

**Follow-up.** How is that different from implementing CRDTs or operational transformation yourself?

### 28. How does reconnect catch up?

The app gets a fresh authorized connection, and the SDK can use the last-known server clock. The room can send incremental data or rehydrate the document when the incremental history is insufficient.

**Follow-up.** What if the previous editor role changed during disconnect?

### 29. Can users work offline indefinitely?

A live tab may replay speculative work after reconnect. Closing it, getting revoked, or losing unacknowledged changes can prevent recovery. I would describe offline durability as deferred.

**Follow-up.** What would an offline-first architecture need to store?

### 30. What does one-step undo mean in a shared editor?

Generated shapes and bindings are grouped into one native editor history operation. Undo produces document mutations that sync to peers. It does not restore a previous global board snapshot.

**Follow-up.** How would you test undo while another user changes an unrelated shape?

## Persistence and thumbnails

[Study the implementation](learning/M2-persistence.md)

### 31. Why are PostgreSQL and SQLite both in the project?

PostgreSQL owns metadata, sharing and discovery. SQLite, via the SDK, owns the editable canvas. That uses each store where its data model and access pattern fit.

**Follow-up.** Why avoid maintaining an equally authoritative PostgreSQL canvas snapshot?

### 32. What does SQLite durability depend on?

An accepted write can survive a process restart when the same durable data directory is available. Losing the disk is a different failure. Recovery then depends on a backup.

**Follow-up.** What would you test before promising a restore?

### 33. What makes a thumbnail derived data?

It is generated from canvas content for the dashboard. It can be regenerated and contains neither editable shape identities nor a synchronization history.

**Follow-up.** What still works if a thumbnail upload fails?

### 34. Why combine debounce and throttle?

The three-second debounce waits for editing to settle. The 30-second scheduler interval limits how often previews are written, with a trailing attempt for newer work.

**Follow-up.** What should camera movement do to these timers?

### 35. Why generate both themes?

The same canvas can have different native appearance in light and dark modes. Exporting both lets the dashboard pick the matching appearance while keeping one published version.

**Follow-up.** How does an older light-only preview degrade?

### 36. How is a stale thumbnail prevented from winning?

The server first stages objects with a new version. Publication checks the expected current version and writer authorization. Two writes based on the same version cannot both win.

**Follow-up.** Why recheck permission after uploading objects?

### 37. Why use signed URLs for private thumbnails?

After an authorized listing, a time-limited URL lets the browser fetch the private object. The repository requests a 120-second lifetime. Access can still survive revocation until expiry for a URL already handed out.

**Follow-up.** How would you reduce that exposure if requirements changed?

### 38. What happens when someone deletes a board with a tab open?

Deletion is serialized against admission. The sync service checks ownership, closes active sessions, and removes the board metadata before removing the local file on successful deletion.

**Follow-up.** How does a direct database deletion get noticed?

### 39. Can deletion be atomic across the stores?

A PostgreSQL transaction can enforce its own constraints and cascades. Storage objects and SQLite files need separate operations, so cleanup can partially fail.

**Follow-up.** What would you reconcile asynchronously?

### 40. When would you consider changing storage topology?

I would start with measured capacity, recovery and operations requirements. A multi-host design would need room ownership, durable placement, and a controlled handover between owners.

**Follow-up.** What happens if two replicas open the same board independently?

## Gemini and quotas

[Study the implementation](learning/M3-ai-infrastructure.md)

### 41. What does structured output buy over a free-text answer?

It asks Gemini for JSON that is easier to parse and render. A second application schema checks exact limits and semantic rules, such as whether an edge target exists.

**Follow-up.** Can validated JSON still be factually wrong?

### 42. Why do provider and application schemas differ?

A provider accepts a subset of schema features and has complexity limits. The application can enforce graph and bounds checks after the result returns without asking the provider to handle every constraint.

**Follow-up.** Which live failure illustrated that distinction?

### 43. What happened during live flowchart verification?

Gemini rejected the provider schema with HTTP 400 when it included large array bounds. We simplified the provider schema and kept strict Zod limits. The approved retry succeeded.

**Follow-up.** What evidence could a mock test provide for the same issue?

### 44. Why keep Gemini on the server?

That protects the API credential and gives the app a common place for current board authorization, quota admission and error mapping. The browser receives feature data and safe errors.

**Follow-up.** What would exposing a generic prompt endpoint bypass?

### 45. How do the AI limits differ?

Rolling windows limit how many requests the account starts over time. A lease limits simultaneous work. Defaults are five per minute, 30 per day and one concurrent generation.

**Follow-up.** Whose limits apply to a shared board?

### 46. How is simultaneous quota admission made atomic?

A PostgreSQL transaction takes a per-user advisory lock. It counts recent usage and live leases, then consumes admission under that same lock.

**Follow-up.** What happens if four minute-window requests already exist and two arrive together?

### 47. Why keep history after releasing the lease?

A completed call should stop using concurrency capacity and still count against the rolling limits. The release operation clears the active lease without discarding its usage record.

**Follow-up.** What recovers concurrency when the process crashes?

### 48. What does an abort signal guarantee?

It can cancel the local transport or stop local waiting where the dependency supports it. It cannot guarantee the remote service stopped processing or charging.

**Follow-up.** Why let a timed-out request's lease expire?

### 49. When do you retry Gemini?

The adapter retries selected transient upstream statuses once within the time budget. Repeating the same invalid schema or permission error would accomplish little.

**Follow-up.** Why is browser-side automatic retry avoided?

### 50. What belongs in AI logs?

The service can log a request ID, operation, model, duration and outcome. Prompts, private board content, raw provider diagnostics, and credentials are outside that log payload.

**Follow-up.** How would you diagnose a quota versus provider outage?

## Graph generation and editable insertion

[Study the implementation](learning/M3-flowchart-generation.md)

### 51. Why ask the model for a graph instead of SVG?

A semantic graph lets me check references, position nodes deterministically and map them to editable native records. An SVG image would skip those editable relationships.

**Follow-up.** What exactly is the model responsible for?

### 52. What is a directed graph?

It is a set of vertices joined by edges with direction. Directions make the order explicit and allow branches, merges and retry loops.

**Follow-up.** How does a DAG differ?

### 53. What makes a valid flowchart here?

It has supported node types, unique IDs, bounded labels and valid edge endpoints, with maxima of 30 nodes and 60 edges. Legitimate cycles and disconnected components are supported.

**Follow-up.** Can two differently labeled edges connect the same pair?

### 54. Why use Dagre?

It gives us a maintained hierarchical layout with rank spacing, direction and edge hints. The app can keep its adapter isolated instead of writing and maintaining its own layout algorithm.

**Follow-up.** How would you decide a different library is warranted?

### 55. Why use a named multigraph?

Edge names give parallel connections separate identity even when their endpoints match. It prevents one setEdge call from replacing an earlier connection between the same pair.

**Follow-up.** What may still happen visually to parallel connectors?

### 56. How do you convert Dagre coordinates?

Dagre's node positions are centers. Subtract half the width and height to get the upper-left coordinate used in canvas placement. The adapter returns the associated bounds.

**Follow-up.** What is the top-left of a 60 by 40 box centered at 100, 80?

### 57. How does a decision look different from a process?

The mapping uses a diamond for decisions and a rectangle for processes. Start and end use ovals, and input/output uses the native slanted rhombus geometry.

**Follow-up.** Why size decision shapes more generously?

### 58. How are connectors made editable?

The mapper creates native arrows with terminal bindings. It uses a zero-bend arc for appropriate aligned paths and native elbows for turns or feedback. Text is editable rich text.

**Follow-up.** What happens when someone moves a bound node?

### 59. Why can the preview route differ from the canvas?

The preview approximates turns with shared anchors. tldraw owns the final native route and cannot take every arbitrary Dagre waypoint as an editable arrow path.

**Follow-up.** What can happen in a dense diagram?

### 60. How do you avoid partial insertion?

The app checks read-only and capacity and groups creation behind a history mark. On failure it rolls back to the mark. Fresh shape IDs make repeated insertion independent.

**Follow-up.** Why is this different from a distributed transaction?

## Brainstorming and summarization

[Study the implementation](learning/M3-board-summarization.md)

### 61. What does the brainstorm endpoint return?

It returns a short title and three to twelve ideas of up to 160 characters each. The result is semantic text ready for preview.

**Follow-up.** What kind of duplicate does the schema detect?

### 62. Can brainstorm validation prove diversity?

It catches identical ideas after normalization, case folding and whitespace cleanup. Two phrases with the same meaning can still pass. That kind of semantic diversity is harder to enforce.

**Follow-up.** What additional check might help, and what would it cost?

### 63. Why use native note shapes?

Users can edit their text, change style and move notes individually. The native draw font and colors integrate with the canvas, and all accepted notes can be undone together.

**Follow-up.** How does this differ from importing a rendered grid image?

### 64. Why measure sticky-note height?

Text wraps differently with its actual font and available width. The next grid row begins after the tallest note in the prior row plus spacing, so it avoids that row's bounds.

**Follow-up.** What does asynchronous font preparation change about insertion checks?

### 65. What does the extractor send for a summary?

It sends the current page's compact text elements and relationships. It recognizes notes, text, geometry, frame names and relevant arrow labels.

**Follow-up.** What happens when both bound endpoints are supported?

### 66. How are unbound arrows represented?

A labeled arrow without two supported endpoints can remain a text element. A relationship only refers to two supported elements with native bindings.

**Follow-up.** Why is an arrow near a box insufficient to create a semantic relationship?

### 67. What is missing from the summary input?

It excludes assets, screenshots, freehand meaning, styles, camera, selection and presence. It's a semantic-text summary rather than a visual understanding pipeline.

**Follow-up.** When would a multimodal approach fit the requirements better?

### 68. How do summary limits work?

The request parser has a 128 KiB cap. It allows up to 80 elements, 120 relationships and 12,000 text characters overall, plus field limits. The separate prompt limit remains 4,000 characters.

**Follow-up.** Why are character, byte and token budgets distinct?

### 69. How does the summary avoid treating board text as instructions?

The system instruction tells the model to treat board text as data and summarize it only. That reduces risk without proving resistance to every prompt injection or factual error.

**Follow-up.** What parts are checked deterministically on the server?

### 70. Why allow viewers to summarize?

The operation derives text from submitted page content and doesn't edit the document. It still requires board access and uses the requester's quota.

**Follow-up.** What degree of provenance does the server verify?

## Assistant UI

[Study the implementation](learning/M3-ai-interface.md)

### 71. Why preview before inserting?

A valid model answer might still be unwanted. Preview lets the user inspect it before making an edit that other people would see.

**Follow-up.** Which AI mode never inserts canvas shapes?

### 72. Why keep the editor mounted?

The editor store owns an active sync session and local interaction state. Keeping the canvas mounted lets me change panels without replacing that state.

**Follow-up.** How does a React rerender differ from an unmount?

### 73. How do you block accidental duplicate generations?

The UI uses a synchronous active-request ref in addition to the visible pending state. The server independently enforces quota and a concurrency limit.

**Follow-up.** Why could fast clicks beat only a state-based check?

### 74. How do you recognize a stale result?

The hook checks the request's controller identity and current page and resets on changes to board, editor, page, mode or viewer context. A late result then cannot take over the current preview.

**Follow-up.** Why wouldn't checking the current page alone be enough?

### 75. What if the board disconnects after a valid response?

Insertion checks online status and read-only state again. Brainstorming repeats those checks after loading the note font. Failure feedback preserves the preview for another attempt.

**Follow-up.** Which of those checks also belongs at a server boundary?

### 76. Where does an insertion appear?

The assistant chooses a position near the visible page-space viewport and uses the repositioned result to bring the new content into view. It tries to avoid getting in the way of existing content.

**Follow-up.** Why do page-space coordinates matter here?

### 77. How does the UI handle mobile and desktop layouts?

The desktop assistant defaults open and runs alongside the canvas. Mobile defaults closed and uses a sheet. The mounted editor keeps its session in both layouts.

**Follow-up.** What is the connection-state risk of tucking the canvas inside a conditional?

### 78. What happens when clipboard access fails?

The UI shows a safe error and leaves the rendered summary available for manual selection and copying.

**Follow-up.** Why should the clipboard result still be tied to the current preview?

## Sharing and revocation

[Study the implementation](learning/M4-sharing-and-authorization.md)

### 79. Why keep ownership out of board_members?

boards.owner_id is the canonical owner. Membership represents editor and viewer access, with one row per board/user pair. A redundant owner record is prohibited.

**Follow-up.** What do you gain from the user_id index?

### 80. Can an editor rename a board?

No. Editors write canvas and can generate and summarize. Owners manage metadata, deletion and membership. Viewers have read-only canvas but can summarize.

**Follow-up.** Where are those permissions enforced apart from the UI?

### 81. How do board and member policies avoid recursion?

A narrowly scoped privileged helper can inspect the underlying membership without re-entering the policy chain. Its search path and grants are restricted.

**Follow-up.** Why is a SECURITY DEFINER helper worth reviewing closely?

### 82. How do you look up a member without exposing a directory?

The verified owner supplies one normalized exact email. A privileged RPC checks board ownership, applies a per-owner budget and resolves just that account if it exists.

**Follow-up.** Why is even an exact-email result sensitive?

### 83. How do you authorize a WebSocket handshake?

Next.js issues a short-lived scoped ticket. The sync service checks its signature, audience, expiry, board and origin, then looks up current access before joining the room.

**Follow-up.** Why doesn't an origin allowlist replace authentication?

### 84. Why include a membership version in the ticket?

A role might change from viewer to editor and back. A new version marks a new authorization state even when the role name is unchanged.

**Follow-up.** What else does expiry protect against?

### 85. How can a viewer be blocked at protocol level?

The sync server uses the SDK's native read-only option after it verifies the role. The native room rejects document writes even if someone constructs requests outside the UI.

**Follow-up.** Can the viewer publish a cursor?

### 86. How do you revoke an active connection?

The app sends a signed invalidation after the database update and the sync process closes the affected stale sessions. Periodic current-access checks provide a fallback.

**Follow-up.** What if a write reaches the room before the close?

### 87. What happens if a role changes out of band?

The normal invalidation notification may be absent, so periodic rechecks catch the change. New socket admissions still check current access and cannot rely on an old ticket's role.

**Follow-up.** What is the default recheck interval?

### 88. What does a board link grant?

It identifies a board so authorized users can navigate to it. Membership and ownership still decide whether the route and socket accept the caller.

**Follow-up.** How would a real public-link design differ?

## Presence and collaboration

[Study the implementation](learning/M5-presence-and-collaboration.md)

### 89. How does presence differ from document synchronization?

Presence projects live interaction such as cursor, selected shapes and viewport to peers. The room holds it transiently. Shared document records have a durable path into SQLite.

**Follow-up.** What happens to each on a sync restart?

### 90. What is the difference between an account and a collaboration session?

The verified account supplies a stable identity. Separate tabs and devices get separate SDK sessions. That preserves interaction state per connection while the roster can count a user once.

**Follow-up.** What happens to the roster when one of two tabs closes?

### 91. How do you prevent presence impersonation?

The server stamps identity, role, name and color from the verified connection on presence puts and patches. Presence remains informational and cannot authorize edits.

**Follow-up.** Which fields still come from the client?

### 92. Are names and colors unique identifiers?

No. People can choose similar display names and deterministic palette entries can collide. The user UUID remains the stable identity.

**Follow-up.** How do you avoid exposing a full email as a display label?

### 93. Does presence run across boards?

Presence records are distributed within the authorized native room for the board. Different boards have separate room data.

**Follow-up.** How would you test that isolation?

### 94. Why doesn't every cursor update rerender the header?

The header projects identity fields, then compares the projected result for equality. Cursor-only changes still update native overlays but can leave the roster projection unchanged.

**Follow-up.** What changes should trigger a roster render?

### 95. Why can someone appear online briefly after a disconnect?

The SDK uses inactivity detection and a short recovery grace period. Those decisions can delay presence removal after a silent disconnect.

**Follow-up.** What advantage does the grace period provide?

### 96. What is following another collaborator?

It uses native viewport following, so one user can view the page and area another is looking at. The action changes viewing state rather than shared canvas content.

**Follow-up.** Why would it be wrong to persist that movement as shape edits?

## Testing, CI and engineering review

[Study the implementation](learning/M6-testing-and-ci.md)

### 97. How do you choose a test layer?

I choose the boundary where a failure can really happen. Schema rules can use unit tests, while RLS and read-only socket enforcement deserve tests against the actual local engines.

**Follow-up.** Where would you test whether a sharing dialog is usable?

### 98. What do the quota and RLS database tests exercise?

Disposable PGlite runs actual SQL migrations and checks expected results using restricted identities and privileged calls as appropriate. This can catch problems that a mocked repository misses.

**Follow-up.** What hosted behavior does this not demonstrate?

### 99. What is the difference between a fixture and a mock?

A fixture is repeatable test data or setup. A mock substitutes for a dependency or observes how it was called. I can use a real database fixture and a mocked AI provider in different tests.

**Follow-up.** How do you isolate work across test cases?

### 100. What is smoke testing versus regression testing?

Smoke checks ask if a few important paths work end to end. Regression checks encode a bug or behavior that should stay fixed.

**Follow-up.** Which M6 issue had a targeted regression?

### 101. What does branch coverage tell you?

It tracks which alternatives ran, for example allowed and denied authorization paths. Even full branch execution wouldn't prove the assertions check the right outcome.

**Follow-up.** How does that differ from function coverage?

### 102. What did the recorded final checks show?

Locally the M6 checkpoint had 184 passing tests and a successful build. Coverage was 59.58% statements, 53.84% branches, 52.36% functions and 61.92% lines. The documented remote checkpoint passed its quality and build jobs.

**Follow-up.** Why report local and remote coverage separately?

### 103. Why did a clean typecheck fail in CI?

TypeScript needed generated Next.js helpers such as LayoutProps. On a clean runner a prior dev or build command hadn't generated them. The script now does next typegen before tsc.

**Follow-up.** Why is committing a locally generated type artifact a weaker solution?

### 104. Why defer Playwright?

A runner upgrade first blocked Chromium installation. Once the runner was pinned, browser assertions still timed out on CI even though the local suite had passed. The final workflow retains coverage and build gates while browser automation is deferred.

**Follow-up.** What would help make browser automation reliable in the future?

### 105. What socket leak did the engineering review find?

Native session handover detached a superseded transport that could remain open. The app now closes the previous tracked socket and protects the replacement from a late close handler.

**Follow-up.** Why not close every socket for that account?

### 106. How did you bound deletion cleanup?

The storage work shares a six-second deadline with the deletion attempt after a separate owner lookup. Cooperative fetches receive the signal so a stalled operation can be canceled.

**Follow-up.** What cross-store risk remains after a successful metadata deletion?

### 107. What does graceful shutdown do here?

The sync service stops admitting new work, clears maintenance intervals, closes rooms and database handles, and terminates transports. I would still test deployment-specific restart and recovery behavior before promising it.

**Follow-up.** What would you observe during a restart drill?

### 108. What production claims can you support?

I can cite source behavior, focused tests and recorded CI and browser verification for specific workflows. Load limits, disaster recovery, licensing clearance and deployed availability remain separate work.

**Follow-up.** What result would you measure first before calling it ready for production?

## System design follow-through

### 109. Where would you look if the dashboard works but canvas never connects?

I would separate the board page, ticket endpoint and socket upgrade. A board can be visible in PostgreSQL while the sync URL, allowed origin, shared signing key or current role check prevents a connection.

**Follow-up.** Which safe diagnostics can distinguish a bad ticket from unavailable sync service?

### 110. How could a thumbnail reveal private content even with a private bucket?

A correctly issued signed URL lets anyone holding that URL read the object until it expires. The bucket can stay private and that URL still needs careful handling.

**Follow-up.** Why shouldn't a signed URL become permanent board metadata?

### 111. What happens to quota when an editor uses AI on someone else's board?

Authorization comes from the editor's membership on that board. The admission record uses the verified editor's account. Editing several boards does not create separate buckets of requester quota.

**Follow-up.** What would have to change to add a board-wide spend budget alongside per-user limits?

### 112. How would you decide where to make a new permission check?

I would locate the operation with authority to change the data and check there. A UI decision can explain what’s available. A mutation endpoint, RLS policy, or WebSocket room must still enforce the operation.

**Follow-up.** Which layer rejects a viewer's hand-crafted document update?

### 113. What can fail between preparing a result and committing it?

The page or connection can change while fonts load, or a user can lose authorization while images upload. I check the relevant current state at the commit boundary even after preparation succeeds.

**Follow-up.** How does the thumbnail publication SQL serialize with a concurrent membership change?

### 114. Why would you choose a local regression over a broad browser test?

If the failure is caused by a race between old socket cleanup and a replacement, a narrow test can control those two connections and assert precisely which stays open. Browser coverage still helps with whole-user workflows.

**Follow-up.** When would a narrow test miss the real behavior?

### 115. Why did you keep internal image export after removing export commands?

Thumbnails need a programmatic native image API. The editor removes unsupported user-facing export actions and file handlers while retaining that internal capability.

**Follow-up.** Which application component uses the remaining API?

### 116. How do you review a dependency upgrade to tldraw?

I would review compatible versions of the editor and sync packages together, check the presence interception behavior and protocol boundaries, and run focused room, read-only and handover regressions before trusting the upgrade.

**Follow-up.** Why does a hook invoked before a presence patch matter?

### 117. How would you design a backup verification exercise?

I would start with a consistent SQLite copy, restore it into an isolated sync service, and confirm document content and permissions using matched board metadata. I would record time and data loss only after running the exercise.

**Follow-up.** Why can't a thumbnail or metadata backup replace the SQLite copy?

### 118. What would you measure before adding horizontal scaling?

I would measure connections per room and process, write and sync latency, authorization lookup volume, storage growth, and memory after rooms become idle. Those observations can identify the bottleneck and an appropriate ownership strategy.

**Follow-up.** How might per-board routing help while leaving a single busy board constrained?

### 119. How do you present the dependency audit result accurately?

I would say npm audit found zero known vulnerabilities at the M6 checkpoint. The audit compares the resolved packages with known advisories. Security still depends on our own authorization, configuration and runtime boundaries.

**Follow-up.** What would an audit miss in this project's thumbnail or ticket logic?

### 120. What is the most important architectural trade-off you made?

I chose native tldraw behavior for editable canvases and synchronization. That saved an application-owned merge and graphics engine, and it left us responsible for permission checks, deployment topology, resource lifecycle and durable storage.

**Follow-up.** Which project constraints would make you reconsider this decision?

For system-wide evidence and trade-offs, see the [architecture](architecture.md), [security model](security.md), [testing record](testing.md), and [decision records](decisions.md).
