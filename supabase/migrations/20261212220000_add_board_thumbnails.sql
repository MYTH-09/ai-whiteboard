ALTER TABLE public.boards
    ADD COLUMN thumbnail_path text,
    ADD COLUMN thumbnail_version uuid,
    ADD CONSTRAINT boards_thumbnail_path_matches_version CHECK (
        thumbnail_path IS NULL OR (
            thumbnail_version IS NOT NULL AND thumbnail_path IN (
                id::text || '/' || thumbnail_version::text || '.webp',
                id::text || '/' || thumbnail_version::text || '.png'
            )
        )
    );

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('board-thumbnails', 'board-thumbnails', false, 1048576, ARRAY['image/webp', 'image/png']);

-- The board relationship is the read boundary. M4 can extend it to board members.
-- Only the server may mutate thumbnail metadata and objects after checking board ownership.
CREATE POLICY board_thumbnails_select_own
ON storage.objects
FOR SELECT
TO authenticated
USING (
    bucket_id = 'board-thumbnails'
    AND EXISTS (
        SELECT 1 FROM public.boards
        WHERE boards.thumbnail_path = objects.name
          AND boards.owner_id = (SELECT auth.uid())
    )
);
