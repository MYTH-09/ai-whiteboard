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
