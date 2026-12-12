CREATE TABLE private.board_member_lookups (
    requester_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    requested_at timestamptz NOT NULL
);

CREATE INDEX board_member_lookups_requester_time_idx
ON private.board_member_lookups (requester_id, requested_at);

ALTER TABLE private.board_member_lookups ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.board_member_lookups FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.lookup_board_member_email(p_board_id uuid, p_requester_id uuid, p_email text)
RETURNS TABLE (status text, user_id uuid)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    checked_at timestamptz;
    id_match uuid;
    match_count bigint;
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM public.boards AS board
        WHERE board.id = p_board_id AND board.owner_id = p_requester_id
    ) THEN
        RETURN QUERY SELECT 'denied'::text, NULL::uuid;
        RETURN;
    END IF;

    IF p_email IS NULL OR char_length(p_email) NOT BETWEEN 3 AND 254
       OR p_email <> lower(btrim(p_email)) OR p_email !~ '^[^[:space:]@]+@[^[:space:]@]+$' THEN
        RETURN QUERY SELECT 'invalid'::text, NULL::uuid;
        RETURN;
    END IF;

    PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_requester_id::text, 819321));
    checked_at := pg_catalog.clock_timestamp();

    DELETE FROM private.board_member_lookups
    WHERE requester_id = p_requester_id AND requested_at <= checked_at - interval '24 hours';

    IF EXISTS (
        SELECT 1 FROM private.board_member_lookups
        WHERE requester_id = p_requester_id
        GROUP BY requester_id
        HAVING count(*) >= 50 OR count(*) FILTER (WHERE requested_at > checked_at - interval '1 minute') >= 10
    ) THEN
        RETURN QUERY SELECT 'limited'::text, NULL::uuid;
        RETURN;
    END IF;

    INSERT INTO private.board_member_lookups VALUES (p_requester_id, checked_at);

    SELECT (array_agg(candidate.id))[1], count(*) INTO id_match, match_count
    FROM (
        SELECT account.id FROM auth.users AS account
        WHERE lower(account.email) = p_email
        LIMIT 2
    ) AS candidate;

    IF match_count <> 1 THEN
        RETURN QUERY SELECT 'missing'::text, NULL::uuid;
    ELSE
        RETURN QUERY SELECT 'found'::text, id_match;
    END IF;
END;
$$;

CREATE FUNCTION public.list_board_member_emails(p_board_id uuid, p_requester_id uuid)
RETURNS TABLE (user_id uuid, email text, role text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT owner.id, owner.email::text, 'owner'::text
    FROM public.boards AS board
    JOIN auth.users AS owner ON owner.id = board.owner_id
    WHERE board.id = p_board_id AND board.owner_id = p_requester_id
    UNION ALL
    SELECT member.user_id, account.email::text, member.role
    FROM public.boards AS board
    JOIN public.board_members AS member ON member.board_id = board.id
    JOIN auth.users AS account ON account.id = member.user_id
    WHERE board.id = p_board_id AND board.owner_id = p_requester_id;
$$;

REVOKE ALL ON FUNCTION public.lookup_board_member_email(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.list_board_member_emails(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.lookup_board_member_email(uuid, uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.list_board_member_emails(uuid, uuid) TO service_role;
