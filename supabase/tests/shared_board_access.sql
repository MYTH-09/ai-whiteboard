BEGIN;

INSERT INTO auth.users (id) VALUES
    ('08140200-0000-4000-8000-000000000001'),
    ('08140200-0000-4000-8000-000000000002'),
    ('08140200-0000-4000-8000-000000000003'),
    ('08140200-0000-4000-8000-000000000004');

INSERT INTO public.boards (id, owner_id, title, thumbnail_path, thumbnail_version) VALUES (
    '08140200-0000-4000-8000-000000000011', '08140200-0000-4000-8000-000000000001', 'Shared access fixture',
    '08140200-0000-4000-8000-000000000011/08140200-0000-4000-8000-000000000021.png',
    '08140200-0000-4000-8000-000000000021'
);
INSERT INTO public.board_members (board_id, user_id, role) VALUES
    ('08140200-0000-4000-8000-000000000011', '08140200-0000-4000-8000-000000000002', 'editor'),
    ('08140200-0000-4000-8000-000000000011', '08140200-0000-4000-8000-000000000003', 'viewer');
INSERT INTO storage.objects (bucket_id, name) VALUES
    ('board-thumbnails', '08140200-0000-4000-8000-000000000011/08140200-0000-4000-8000-000000000021.png'),
    ('board-thumbnails', '08140200-0000-4000-8000-000000000011/08140200-0000-4000-8000-000000000021.dark.png'),
    ('board-thumbnails', '08140200-0000-4000-8000-000000000011/08140200-0000-4000-8000-000000000099.png');

DO $$
BEGIN
    IF has_function_privilege('anon', 'public.publish_board_thumbnail(uuid,uuid,uuid,uuid,text,uuid)', 'EXECUTE')
        OR has_function_privilege('authenticated', 'public.publish_board_thumbnail(uuid,uuid,uuid,uuid,text,uuid)', 'EXECUTE') THEN
        RAISE EXCEPTION 'Public thumbnail publication privilege';
    END IF;
END;
$$;

SET LOCAL ROLE authenticated;
DO $$
DECLARE actor uuid;
BEGIN
    FOREACH actor IN ARRAY ARRAY[
        '08140200-0000-4000-8000-000000000001'::uuid,
        '08140200-0000-4000-8000-000000000002'::uuid,
        '08140200-0000-4000-8000-000000000003'::uuid,
        '08140200-0000-4000-8000-000000000004'::uuid
    ] LOOP
        PERFORM set_config('request.jwt.claim.sub', actor::text, true);
        PERFORM set_config('request.jwt.claims', json_build_object('sub', actor, 'role', 'authenticated')::text, true);
        IF (SELECT count(*) FROM storage.objects WHERE bucket_id = 'board-thumbnails'
            AND name LIKE '08140200-0000-4000-8000-000000000011/%') <>
            (CASE WHEN actor::text LIKE '%000004' THEN 0 ELSE 2 END) THEN
            RAISE EXCEPTION 'Incorrect Storage visibility';
        END IF;
    END LOOP;
END;
$$;
RESET ROLE;

DO $$
DECLARE board uuid := '08140200-0000-4000-8000-000000000011';
        editor uuid := '08140200-0000-4000-8000-000000000002';
        viewer uuid := '08140200-0000-4000-8000-000000000003';
        previous uuid := '08140200-0000-4000-8000-000000000021';
        replacement uuid := '08140200-0000-4000-8000-000000000022';
        editor_version uuid;
        viewer_version uuid;
BEGIN
    SELECT access_version INTO editor_version FROM public.board_members WHERE board_id = board AND user_id = editor;
    SELECT access_version INTO viewer_version FROM public.board_members WHERE board_id = board AND user_id = viewer;

    IF public.publish_board_thumbnail(board, viewer, viewer_version, previous, NULL, replacement) THEN
        RAISE EXCEPTION 'Viewer published a thumbnail';
    END IF;
    IF public.publish_board_thumbnail(board, editor, editor_version, NULL, NULL, replacement) THEN
        RAISE EXCEPTION 'Stale thumbnail version allowed';
    END IF;
    IF NOT public.publish_board_thumbnail(board, editor, editor_version, previous, NULL, replacement) THEN
        RAISE EXCEPTION 'Authorized editor cannot publish';
    END IF;
    UPDATE public.board_members SET role = 'viewer' WHERE board_id = board AND user_id = editor;
    UPDATE public.board_members SET role = 'editor' WHERE board_id = board AND user_id = editor;
    IF public.publish_board_thumbnail(board, editor, editor_version, replacement, NULL, previous) THEN
        RAISE EXCEPTION 'Obsolete membership version allowed after role restoration';
    END IF;
    DELETE FROM public.board_members WHERE board_id = board AND user_id = editor;
    IF public.publish_board_thumbnail(board, editor, editor_version, replacement, NULL, previous) THEN
        RAISE EXCEPTION 'Removed editor published a thumbnail';
    END IF;
    IF NOT public.publish_board_thumbnail(
        board, '08140200-0000-4000-8000-000000000001', NULL, replacement,
        board::text || '/' || previous::text || '.png', previous
    ) THEN
        RAISE EXCEPTION 'Owner failed to republish preview';
    END IF;
END;
$$;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '08140200-0000-4000-8000-000000000002', true);
SELECT set_config('request.jwt.claims', '{"sub":"08140200-0000-4000-8000-000000000002","role":"authenticated"}', true);
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM storage.objects WHERE bucket_id = 'board-thumbnails'
        AND name LIKE '08140200-0000-4000-8000-000000000011/%') THEN
        RAISE EXCEPTION 'Removed editor can still read private thumbnails';
    END IF;
END;
$$;
ROLLBACK;
