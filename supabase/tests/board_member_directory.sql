-- Execute as a database administrator. Every synthetic row is rolled back.
BEGIN;
INSERT INTO auth.users (id, email) VALUES
    ('08140100-0000-4000-8000-000000000001', 'm4-directory-owner@example.test'),
    ('08140100-0000-4000-8000-000000000002', 'm4-directory-member@example.test'),
    ('08140100-0000-4000-8000-000000000003', 'm4-directory-outsider@example.test');
INSERT INTO public.boards (id, owner_id, title) VALUES
    ('08140100-0000-4000-8000-000000000011', '08140100-0000-4000-8000-000000000001', 'Directory fixture'),
    ('08140100-0000-4000-8000-000000000012', '08140100-0000-4000-8000-000000000001', 'Second directory fixture');
INSERT INTO public.board_members (board_id, user_id, role) VALUES
    ('08140100-0000-4000-8000-000000000011', '08140100-0000-4000-8000-000000000002', 'editor');

DO $$
BEGIN
    IF has_function_privilege('authenticated', 'public.lookup_board_member_email(uuid,uuid,text)', 'EXECUTE')
       OR has_function_privilege('anon', 'public.lookup_board_member_email(uuid,uuid,text)', 'EXECUTE')
       OR has_function_privilege('authenticated', 'public.list_board_member_emails(uuid,uuid)', 'EXECUTE')
       OR has_function_privilege('anon', 'public.list_board_member_emails(uuid,uuid)', 'EXECUTE') THEN
        RAISE EXCEPTION 'Privileged directory is exposed';
    END IF;
END;
$$;

SET LOCAL ROLE service_role;
DO $$
DECLARE board uuid := '08140100-0000-4000-8000-000000000011';
        second_board uuid := '08140100-0000-4000-8000-000000000012';
        owner_id uuid := '08140100-0000-4000-8000-000000000001';
        member_id uuid := '08140100-0000-4000-8000-000000000002';
        unrelated_id uuid := '08140100-0000-4000-8000-000000000003';
BEGIN
    IF EXISTS (SELECT 1 FROM public.list_board_member_emails(board, member_id)) OR
       EXISTS (SELECT 1 FROM public.list_board_member_emails(board, unrelated_id)) THEN
        RAISE EXCEPTION 'Roster disclosed to nonowner';
    END IF;
    IF (SELECT count(*) FROM public.list_board_member_emails(board, owner_id)) <> 2 OR
       NOT EXISTS (SELECT 1 FROM public.list_board_member_emails(board, owner_id)
                   WHERE user_id = member_id AND role = 'editor' AND email = 'm4-directory-member@example.test') THEN
        RAISE EXCEPTION 'Incorrect owner roster';
    END IF;
    IF (SELECT status FROM public.lookup_board_member_email(board, member_id, 'm4-directory-member@example.test'))
       IS DISTINCT FROM 'denied' THEN RAISE EXCEPTION 'Lookup available to nonowner'; END IF;
    IF (SELECT user_id FROM public.lookup_board_member_email(board, owner_id, 'm4-directory-member@example.test'))
       IS DISTINCT FROM member_id THEN RAISE EXCEPTION 'Exact lookup failed'; END IF;
    IF (SELECT status FROM public.lookup_board_member_email(board, owner_id, 'm4-directory-member%@example.test'))
       IS DISTINCT FROM 'missing' THEN RAISE EXCEPTION 'Lookup treated input as a pattern'; END IF;
    FOR attempt IN 1..8 LOOP
        IF (SELECT status FROM public.lookup_board_member_email(board, owner_id, 'm4-directory-absent@example.test'))
           IS DISTINCT FROM 'missing' THEN RAISE EXCEPTION 'Lookup should miss within quota'; END IF;
    END LOOP;
    IF (SELECT status FROM public.lookup_board_member_email(second_board, owner_id, 'm4-directory-member@example.test'))
       IS DISTINCT FROM 'limited' THEN RAISE EXCEPTION 'Rate limit bypassed by changing board'; END IF;
END;
$$;
RESET ROLE;

DO $$
DECLARE requester uuid := '08140100-0000-4000-8000-000000000001';
BEGIN
    UPDATE private.board_member_lookups
    SET requested_at = now() - interval '2 minutes' WHERE requester_id = requester;
    INSERT INTO private.board_member_lookups
    SELECT requester, now() - interval '2 minutes' FROM generate_series(1, 40);
END;
$$;

SET LOCAL ROLE service_role;
DO $$
BEGIN
    IF (SELECT status FROM public.lookup_board_member_email(
        '08140100-0000-4000-8000-000000000011', '08140100-0000-4000-8000-000000000001',
        'm4-directory-member@example.test')) IS DISTINCT FROM 'limited' THEN
        RAISE EXCEPTION 'Daily lookup limit bypassed';
    END IF;
END;
$$;
RESET ROLE;
ROLLBACK;
