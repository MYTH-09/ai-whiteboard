BEGIN;

-- Replace these values before running the test.
-- Use UUIDs of existing test authentication users.

SELECT set_config(
    'test.alice_id',
    'ALICE_UUID',
    true
);

SELECT set_config(
    'test.bob_id',
    'BOB_UUID',
    true
);


-- Create isolated test fixtures.

INSERT INTO public.boards (id, owner_id, title)
VALUES
    (
        '00000000-0000-4000-8000-000000000001',
        current_setting('test.alice_id')::uuid,
        'RLS Test - Alice'
    ),
    (
        '00000000-0000-4000-8000-000000000002',
        current_setting('test.bob_id')::uuid,
        'RLS Test - Bob'
    );


-- Simulate Alice.

SET LOCAL ROLE authenticated;

SELECT set_config(
    'request.jwt.claim.sub',
    current_setting('test.alice_id'),
    true
);


DO $$
DECLARE
    affected_rows INTEGER;
BEGIN

    -- Test 1: Alice can read her own board.

    IF NOT EXISTS (
        SELECT 1
        FROM public.boards
        WHERE id =
            '00000000-0000-4000-8000-000000000001'
    ) THEN
        RAISE EXCEPTION
            'FAIL: Alice cannot read her own board';
    END IF;

    RAISE NOTICE 'PASS: Read own board';


    -- Test 2: Alice cannot read Bob's board.

    IF EXISTS (
        SELECT 1
        FROM public.boards
        WHERE id =
            '00000000-0000-4000-8000-000000000002'
    ) THEN
        RAISE EXCEPTION
            'FAIL: Alice can read Bob''s board';
    END IF;

    RAISE NOTICE 'PASS: Cannot read another user''s board';


    -- Test 3: Alice can create her own board.

    INSERT INTO public.boards (owner_id, title)
    VALUES (
        current_setting('test.alice_id')::uuid,
        'RLS Test - Created by Alice'
    );

    RAISE NOTICE 'PASS: Create own board';


    -- Test 4: Alice cannot create a board for Bob.

    BEGIN
        INSERT INTO public.boards (owner_id, title)
        VALUES (
            current_setting('test.bob_id')::uuid,
            'Unauthorized board'
        );

        RAISE EXCEPTION
            'FAIL: Alice created a board for Bob';

    EXCEPTION
        WHEN insufficient_privilege THEN
            RAISE NOTICE
                'PASS: Cannot create board for another user';
    END;


    -- Test 5: Alice can rename her own board.

    UPDATE public.boards
    SET title = 'Renamed by Alice'
    WHERE id =
        '00000000-0000-4000-8000-000000000001';

    GET DIAGNOSTICS affected_rows = ROW_COUNT;

    IF affected_rows <> 1 THEN
        RAISE EXCEPTION
            'FAIL: Alice cannot rename her own board';
    END IF;

    RAISE NOTICE 'PASS: Rename own board';


    -- Test 6: Alice cannot rename Bob's board.

    UPDATE public.boards
    SET title = 'Unauthorized rename'
    WHERE id =
        '00000000-0000-4000-8000-000000000002';

    GET DIAGNOSTICS affected_rows = ROW_COUNT;

    IF affected_rows <> 0 THEN
        RAISE EXCEPTION
            'FAIL: Alice renamed Bob''s board';
    END IF;

    RAISE NOTICE 'PASS: Cannot rename another user''s board';


    -- Test 7: Alice cannot transfer ownership.

    BEGIN
        UPDATE public.boards
        SET owner_id = current_setting('test.bob_id')::uuid
        WHERE id =
            '00000000-0000-4000-8000-000000000001';

        RAISE EXCEPTION
            'FAIL: Alice transferred ownership';

    EXCEPTION
        WHEN insufficient_privilege THEN
            RAISE NOTICE 'PASS: Cannot transfer ownership';
    END;


    -- Test 8: Alice cannot modify creation timestamps.

    BEGIN
        UPDATE public.boards
        SET created_at = now()
        WHERE id =
            '00000000-0000-4000-8000-000000000001';

        RAISE EXCEPTION
            'FAIL: Alice modified creation timestamp';

    EXCEPTION
        WHEN insufficient_privilege THEN
            RAISE NOTICE
                'PASS: Cannot modify creation timestamp';
    END;


    -- Test 9: Alice cannot delete Bob's board.

    DELETE FROM public.boards
    WHERE id =
        '00000000-0000-4000-8000-000000000002';

    GET DIAGNOSTICS affected_rows = ROW_COUNT;

    IF affected_rows <> 0 THEN
        RAISE EXCEPTION
            'FAIL: Alice deleted Bob''s board';
    END IF;

    RAISE NOTICE 'PASS: Cannot delete another user''s board';


    -- Test 10: Alice can delete her own board.

    DELETE FROM public.boards
    WHERE id =
        '00000000-0000-4000-8000-000000000001';

    GET DIAGNOSTICS affected_rows = ROW_COUNT;

    IF affected_rows <> 1 THEN
        RAISE EXCEPTION
            'FAIL: Alice cannot delete her own board';
    END IF;

    RAISE NOTICE 'PASS: Delete own board';

END;
$$;


-- Simulate an unauthenticated request.

RESET ROLE;

SET LOCAL ROLE anon;

SELECT set_config(
    'request.jwt.claim.sub',
    '',
    true
);


DO $$
BEGIN

    -- Test 11: Anonymous users cannot read boards.

    BEGIN
        PERFORM id FROM public.boards;

        RAISE EXCEPTION
            'FAIL: Anonymous user can read boards';

    EXCEPTION
        WHEN insufficient_privilege THEN
            RAISE NOTICE
                'PASS: Anonymous users cannot read boards';
    END;

END;
$$;


RESET ROLE;

SELECT 'All 11 security assertions passed' AS result;

ROLLBACK;