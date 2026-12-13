# M2 — Persistence and thumbnails

PostgreSQL stores relational metadata; SQLite stores authoritative canvas records through native sync storage. Browser memory disappears on reload, while durable storage survives process restart. Avoid duplicate snapshots in Supabase because two authoritative copies create consistency problems.

## Thumbnail pipeline
Export first-page preview independent of viewport, fit approximately 640×360, prefer WebP with PNG fallback. Debounce waits for quiet period; throttle limits write frequency. Defaults are 3 seconds and 30 seconds. Generate native light/dark variants, upload both, publish shared version together. Signed URLs grant temporary read access to private objects. Dashboard resolves theme and selects appropriate variant; older single previews remain usable until regeneration.

## Race example
Export A starts, export B starts later and finishes first. Without version checks A could overwrite newer metadata. Stale-write protection rejects old publication. Deleting a board must clean both files and close its sync room. Preview generation is best effort: leaving before export may show an older image, without losing actual document content.

## Practice
Explain debounce versus throttle, private storage versus public URL, why a thumbnail is not a backup, and why live SQLite backups need consistency guarantees.

## Why publication uses a version

[`createThumbnailScheduler`](../../lib/board-thumbnails/scheduler.ts) waits three seconds after document activity and keeps a trailing update after the 30-second write interval. [`BoardThumbnail`](../../components/whiteboard/board-thumbnail.tsx) exports with `editor.toImage` and native `darkMode` options, using first-page bounds and padding to fit the preview. Empty content clears the preview. Camera moves and presence changes are outside the document subscription.

In [`replaceBoardThumbnail`](../../lib/board-thumbnails/repository.ts), staging and publishing are separate steps. The server uploads immutable paths for a new UUID and updates the board only if `thumbnail_version` still matches the editor's expectation. If two editors submit the same old version, only one publishes; the stale writer gets 409. The client schedules a new export after observing the current version. [`BoardPreview`](../../components/dashboard/board-preview.tsx) switches signed variants with the resolved theme, falls back to the light image for a missing dark variant and uses the placeholder on image failure.

## Follow the data after a draw

1. The authorized room applies a document update through SDK storage. SQLite is an embedded database in the sync process. The cloud PostgreSQL service owns board access and discovery, so it can answer “which boards can I open?” without loading any canvas.
2. After a local document edit settles, the editor exports the first page. Preview generation waits for synchronization, then uses the same native scene in two themes. A quiet-period timer avoids exporting on every pen event, and the write interval limits upload frequency.
3. The server stages the new objects, then checks the board version and current writer authorization in the publication operation. Readers use short-lived signed URLs issued for private objects. The requested lifetime is 120 seconds. A previously signed URL can remain usable after role revocation until it expires.
4. The dashboard sees either the published pair of objects, a legacy light image, or a placeholder. A thumbnail failure leaves the actual document available.

The scheduler chooses the later of the debounce and throttle boundaries. Updating an edit timestamp moves the first boundary. A recent write moves the second. [Scheduler](../../lib/board-thumbnails/scheduler.ts)

```ts
const due = Math.max(changedAt + 3_000, lastWrite + 30_000);
```

## Follow a delete

The per-board queue serializes deletion against socket admission. The sync server verifies ownership, closes active sessions, then deletes the authorized board row through its directory adapter. Membership cascades in PostgreSQL. Thumbnail cleanup is best effort under a shared deadline in that adapter, and the sync file is removed after metadata deletion succeeds. PostgreSQL, Storage and the filesystem cannot all participate in one SQL transaction. An orphaned file or object has to be considered separately from whether the board is reachable. The sync service reconciles orphan SQLite files. Thumbnail orphan reconciliation and tested off-host backup and recovery remain future work. [Sync server](../../sync-server/server.ts) · [Directory adapter](../../sync-server/index.ts) · [Database lifecycle](../database.md#generated-types-and-deletion-lifecycle)

**Practice.** Draw the differences between an app process restart with intact SQLite, accidentally losing the storage volume, and losing a preview object. Only the preview can be regenerated from the other data without restoring a backup.
