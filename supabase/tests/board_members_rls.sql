-- Run as a database administrator. Every fixture and assertion is rolled back.
BEGIN;

INSERT INTO auth.users (id) VALUES
    ('08140000-0000-4000-8000-000000000001'),
    ('08140000-0000-4000-8000-000000000002'),
    ('08140000-0000-4000-8000-000000000003'),
    ('08140000-0000-4000-8000-000000000004');

INSERT INTO public.boards (id, owner_id, title) VALUES
    ('08140000-0000-4000-8000-000000000011', '08140000-0000-4000-8000-000000000001', 'M4 Policy Fixture'),
    ('08140000-0000-4000-8000-000000000012', '08140000-0000-4000-8000-000000000004', 'M4 Other Fixture');

UPDATE public.boards
SET thumbnail_version = '08140000-0000-4000-8000-000000000021',
    thumbnail_path = '08140000-0000-4000-8000-000000000011/08140000-0000-4000-8000-000000000021.png'
WHERE id = '08140000-0000-4000-8000-000000000011';

INSERT INTO storage.objects (bucket_id, name) VALUES
    ('board-thumbnails', '08140000-0000-4000-8000-000000000011/08140000-0000-4000-8000-000000000021.png'),
    ('board-thumbnails', '08140000-0000-4000-8000-000000000011/08140000-0000-4000-8000-000000000021.dark.png');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '08140000-0000-4000-8000-000000000001', true);
SELECT set_config('request.jwt.claims', '{"sub":"08140000-0000-4000-8000-000000000001","role":"authenticated"}', true);

DO $$
DECLARE board uuid := '08140000-0000-4000-8000-000000000011';
        editor uuid := '08140000-0000-4000-8000-000000000002';
        viewer uuid := '08140000-0000-4000-8000-000000000003';
        owner_id uuid := '08140000-0000-4000-8000-000000000001';
BEGIN
    INSERT INTO public.board_members (board_id, user_id, role)
    VALUES (board, editor, 'editor'), (board, viewer, 'viewer');
    IF (SELECT count(*) FROM public.board_members WHERE board_id = board) <> 2 THEN
        RAISE EXCEPTION 'Owner cannot read memberships';
    END IF;
    UPDATE public.board_members SET role = 'viewer' WHERE board_id = board AND user_id = editor;
    IF NOT FOUND THEN RAISE EXCEPTION 'Owner cannot update membership'; END IF;
    UPDATE public.board_members SET role = 'editor' WHERE board_id = board AND user_id = editor;
    DELETE FROM public.board_members WHERE board_id = board AND user_id = viewer;
    IF NOT FOUND THEN RAISE EXCEPTION 'Owner cannot delete membership'; END IF;
    INSERT INTO public.board_members (board_id, user_id, role) VALUES (board, viewer, 'viewer');
    IF (SELECT count(*) FROM storage.objects WHERE bucket_id = 'board-thumbnails' AND name LIKE board::text || '/%') <> 1 THEN
        RAISE EXCEPTION 'Expected owner visibility for primary thumbnail only';
    END IF;
    UPDATE public.boards SET title = 'Renamed' WHERE id = board;
    IF NOT FOUND THEN RAISE EXCEPTION 'Owner cannot rename'; END IF;

    BEGIN
        INSERT INTO public.board_members (board_id, user_id, role) VALUES (board, editor, 'viewer');
        RAISE EXCEPTION 'Duplicate membership accepted';
    EXCEPTION WHEN unique_violation THEN NULL;
    END;
    BEGIN
        UPDATE public.board_members SET role = 'owner' WHERE board_id = board AND user_id = editor;
        RAISE EXCEPTION 'Invalid role accepted';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    BEGIN
        INSERT INTO public.board_members (board_id, user_id, role) VALUES (board, owner_id, 'editor');
        RAISE EXCEPTION 'Owner membership accepted';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    BEGIN
        UPDATE public.boards SET owner_id = editor WHERE id = board;
        RAISE EXCEPTION 'Owner changed ownership';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
        UPDATE public.boards SET thumbnail_path = NULL WHERE id = board;
        RAISE EXCEPTION 'Owner can write protected thumbnail metadata';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
END;
$$;

DO $$
DECLARE board uuid := '08140000-0000-4000-8000-000000000011';
        other_board uuid := '08140000-0000-4000-8000-000000000012';
        outsider uuid := '08140000-0000-4000-8000-000000000004';
        actor uuid;
BEGIN
    FOREACH actor IN ARRAY ARRAY[
        '08140000-0000-4000-8000-000000000002'::uuid,
        '08140000-0000-4000-8000-000000000003'::uuid,
        outsider
    ] LOOP
        PERFORM set_config('request.jwt.claim.sub', actor::text, true);
        PERFORM set_config('request.jwt.claims', json_build_object('sub', actor, 'role', 'authenticated')::text, true);
        IF (SELECT count(*) FROM public.boards WHERE id = board) <> (CASE WHEN actor = outsider THEN 0 ELSE 1 END) THEN
            RAISE EXCEPTION 'Incorrect board visibility';
        END IF;
        IF (SELECT count(*) FROM public.board_members WHERE board_id = board) <> (CASE WHEN actor = outsider THEN 0 ELSE 1 END) THEN
            RAISE EXCEPTION 'Incorrect membership visibility';
        END IF;
        IF actor <> outsider AND EXISTS (SELECT 1 FROM public.boards WHERE id = other_board) THEN
            RAISE EXCEPTION 'Member can read unrelated board';
        END IF;
        IF EXISTS (SELECT 1 FROM storage.objects WHERE bucket_id = 'board-thumbnails' AND name LIKE board::text || '/%') THEN
            RAISE EXCEPTION 'Nonowner can read thumbnail';
        END IF;
        UPDATE public.boards SET title = 'Unauthorized' WHERE id = board;
        IF FOUND THEN RAISE EXCEPTION 'Nonowner renamed board'; END IF;
        DELETE FROM public.boards WHERE id = board;
        IF FOUND THEN RAISE EXCEPTION 'Nonowner deleted board'; END IF;
        UPDATE public.board_members SET role = 'editor' WHERE board_id = board;
        IF FOUND THEN RAISE EXCEPTION 'Nonowner changed membership'; END IF;
        DELETE FROM public.board_members WHERE board_id = board;
        IF FOUND THEN RAISE EXCEPTION 'Nonowner deleted membership'; END IF;
        BEGIN
            INSERT INTO public.board_members (board_id, user_id, role) VALUES (board, outsider, 'editor');
            RAISE EXCEPTION 'Nonowner granted membership';
        EXCEPTION WHEN insufficient_privilege THEN NULL;
        END;
        BEGIN
            UPDATE public.board_members SET user_id = outsider WHERE board_id = board;
            RAISE EXCEPTION 'Nonowner can write member identity';
        EXCEPTION WHEN insufficient_privilege THEN NULL;
        END;
    END LOOP;
END;
$$;

RESET ROLE;
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claim.sub', '', true);
SELECT set_config('request.jwt.claims', '{"role":"anon"}', true);

DO $$
BEGIN
    BEGIN
        PERFORM id FROM public.boards;
        RAISE EXCEPTION 'Anonymous board access';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
        PERFORM board_id FROM public.board_members;
        RAISE EXCEPTION 'Anonymous membership access';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
END;
$$;

RESET ROLE;

DO $$
DECLARE board uuid := '08140000-0000-4000-8000-000000000011';
        editor uuid := '08140000-0000-4000-8000-000000000002';
        viewer uuid := '08140000-0000-4000-8000-000000000003';
        owner_id uuid := '08140000-0000-4000-8000-000000000001';
BEGIN
    BEGIN
        UPDATE public.boards SET owner_id = editor WHERE id = board;
        RAISE EXCEPTION 'Privileged ownership transfer accepted';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    BEGIN
        INSERT INTO public.board_members (board_id, user_id, role) VALUES (board, owner_id, 'viewer');
        RAISE EXCEPTION 'Privileged owner membership accepted';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    DELETE FROM auth.users WHERE id = viewer;
    IF EXISTS (SELECT 1 FROM public.board_members WHERE user_id = viewer) THEN
        RAISE EXCEPTION 'Membership survived user deletion';
    END IF;
END;
$$;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '08140000-0000-4000-8000-000000000001', true);
SELECT set_config('request.jwt.claims', '{"sub":"08140000-0000-4000-8000-000000000001","role":"authenticated"}', true);
DO $$
BEGIN
    DELETE FROM public.boards WHERE id = '08140000-0000-4000-8000-000000000011';
    IF NOT FOUND THEN RAISE EXCEPTION 'Owner could not delete board'; END IF;
END;
$$;
RESET ROLE;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM public.board_members WHERE board_id = '08140000-0000-4000-8000-000000000011') THEN
        RAISE EXCEPTION 'Membership survived board deletion';
    END IF;
END;
$$;

ROLLBACK;
