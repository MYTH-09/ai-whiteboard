ALTER TABLE public.board_members
ADD COLUMN access_version uuid NOT NULL DEFAULT gen_random_uuid();

CREATE FUNCTION private.rotate_board_member_access_version()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    IF OLD.role IS DISTINCT FROM NEW.role THEN
        NEW.access_version := pg_catalog.gen_random_uuid();
    END IF;
    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.rotate_board_member_access_version() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER board_members_rotate_access_version
BEFORE UPDATE OF role ON public.board_members
FOR EACH ROW EXECUTE FUNCTION private.rotate_board_member_access_version();

DROP POLICY board_thumbnails_select_own ON storage.objects;
CREATE POLICY board_thumbnails_select_accessible
ON storage.objects FOR SELECT TO authenticated
USING (
    bucket_id = 'board-thumbnails' AND EXISTS (
        SELECT 1 FROM public.boards AS board
        WHERE objects.name IN (
            board.thumbnail_path,
            pg_catalog.regexp_replace(board.thumbnail_path, '\.(webp|png)$', '.dark.\1')
        )
    )
);

-- Serialize editor publication with membership changes. The browser cannot call this RPC.
CREATE FUNCTION public.publish_board_thumbnail(
    p_board_id uuid, p_requester_id uuid, p_access_version uuid,
    p_expected_version uuid, p_path text, p_version uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    current_owner uuid;
BEGIN
    SELECT board.owner_id INTO current_owner
    FROM public.boards AS board WHERE board.id = p_board_id FOR UPDATE;
    IF NOT FOUND THEN RETURN false; END IF;

    IF current_owner = p_requester_id THEN
        IF p_access_version IS NOT NULL THEN RETURN false; END IF;
    ELSE
        PERFORM 1 FROM public.board_members AS member
        WHERE member.board_id = p_board_id AND member.user_id = p_requester_id
          AND member.role = 'editor' AND member.access_version = p_access_version
        FOR SHARE;
        IF NOT FOUND THEN RETURN false; END IF;
    END IF;

    UPDATE public.boards SET thumbnail_path = p_path, thumbnail_version = p_version
    WHERE id = p_board_id AND thumbnail_version IS NOT DISTINCT FROM p_expected_version;
    RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION public.publish_board_thumbnail(uuid, uuid, uuid, uuid, text, uuid)
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.publish_board_thumbnail(uuid, uuid, uuid, uuid, text, uuid)
TO service_role;
