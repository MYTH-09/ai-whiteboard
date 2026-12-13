# M6 Step 2 — Engineering review and hardening

## How to review a security boundary

Trace the path from untrusted input to the operation that can change data. Supabase Auth establishes identity. The application checks board permissions, and PostgreSQL row-level security independently limits what users can read or modify. The sync server verifies the signed ticket, board, origin, expiry, and current membership version before accepting a connection. Native tldraw read-only sessions enforce viewer restrictions on the server. Presence and a disabled UI control do not grant or revoke authority.

The review also followed AI requests through validation, board authorization, and per-requester quota admission. Thumbnail writes recheck the current editor permission and thumbnail version in PostgreSQL before publishing. Unforeseen board-action failures now log a fixed message. This keeps potentially sensitive backend diagnostics out of application logs while preserving the user-facing retry message.

`npm audit` reported zero known vulnerabilities for the installed dependency tree at review time. An audit compares package versions with known advisories. It is separate from reviewing application logic, deployment configuration, and production secrets.

## Findings

| Severity | Confirmed finding | Change |
|---|---|---|
| Critical | None identified in this review | No change |
| High | tldraw 5.7.0 transfers a reused session ID to a new connection and detaches the old socket. The old transport could remain open indefinitely, outside the room session lifecycle. | Track the current transport for each board and session. Close the superseded socket after native handover. |
| Medium | Board deletion waited for best-effort thumbnail cleanup. Storage calls and the list-and-delete loop had no overall deadline. | Use a shared six-second budget for the deletion attempt and cleanup, in addition to the independently bounded owner lookup. A cleanup failure is logged after confirmed board deletion so that canvas cleanup can continue. |
| Low | The unexpected board-action error path logged the complete thrown object. | Keep a fixed diagnostic message and keep the public error generic. |

A resource leak occurs when a resource outlives the work that owns it. Detaching a listener is distinct from closing a network connection. The regression test opens a replacement transport and checks that the old one closes while an unrelated session stays open. A close handler clears the transport map only if it still owns the entry. This prevents a late close event from removing its replacement. The SDK still performs session handover, reconciliation and presence handling.

## Shutdown and failure handling

The sync process stops accepting new connections, clears maintenance intervals, closes active rooms and SQLite handles, and terminates remaining WebSocket transports. Timed database and Storage calls keep slow dependencies from holding those operations open indefinitely. An `AbortSignal` is passed to the actual Storage fetches, so a deadline cancels in-flight transport work. It cannot reverse a request already processed by the provider.

Native tldraw reconnects and reapplies pending local edits where possible. Closing a tab before the server receives an edit can lose that edit. The UI reports disconnected state and reconnects with a fresh ticket. Role revocation closes affected sessions, and periodic membership checks cover out-of-band changes. The read-only and stale-ticket behavior remains covered by real local WebSocket tests.

## Performance and future capacity work

Avoid optimization without evidence. The assistant already blocks duplicate submissions, the thumbnail scheduler coalesces edits, and the collaborator header uses an equality check to avoid rendering for pointer-only changes. Periodic authorization still does lookups for each open room and active unique member. SQLite orphan reconciliation scans stored board IDs. A very large workspace can increase both costs, so measure them before changing the architecture.

Deferred work includes ingress connection budgets for large numbers of distinct sessions, a plan for reviewing orphaned thumbnail objects after out-of-band deletes or ambiguous Storage failures, deployment backup and recovery drills, and browser automation. Already-issued signed thumbnail URLs can remain usable for up to 120 seconds. No hosted settings were verified or changed in this review.

## Trace the lifetime of a replacement socket

A room's logical session can move to another physical socket. tldraw handles the logical handover. The application tracks the active transport for the board/session pair. After successful handover it terminates the previous socket, and the old close listener can remove the map entry only if it still owns that entry. Otherwise a late close from A could clear the entry now owned by B. [Sync server](../../sync-server/server.ts)

```mermaid
sequenceDiagram
    participant A as Old socket
    participant S as Sync service
    participant B as Replacement socket
    B->>S: Reopen same board and session
    S->>S: Admit and replace tracked transport
    S-->>A: Terminate superseded socket
    A-->>S: Late close cannot clear replacement
    B->>S: Continue native synchronization
```

This condition is an ownership check on the map entry. It distinguishes “this socket closed” from “the current socket closed.” The map key includes the board and the verified session namespace. [Transport handover](../../sync-server/server.ts)

```ts
client.once("close", () => {
  if (transports.get(transportId) === client) transports.delete(transportId);
});
```

## Work through a Storage timeout

The owner lookup has its own bound. The delete path then creates a six-second abort signal. The row deletion has a narrower bound nested inside that shared budget. After a successful row deletion, object cleanup inherits the remaining time. Passing the signal into storage requests matters because a timer that only rejects a caller's promise could leave network activity running. A failed object cleanup can leave an orphan. The authorized board stays deleted, and the service can continue local document cleanup. [Directory adapter](../../sync-server/index.ts) · [Storage cleanup](../../lib/board-thumbnails/storage.ts)

Interviewers may ask what to measure next. Start by choosing a realistic scenario and observing session counts, room lifetimes, authorization call volume, and shutdown outcomes. A code inspection can identify potentially unbounded inputs. It cannot establish a measured capacity ceiling or demonstrate disaster recovery. [Security boundaries](../security.md) · [Future verification](../roadmap.md#future-improvements)
