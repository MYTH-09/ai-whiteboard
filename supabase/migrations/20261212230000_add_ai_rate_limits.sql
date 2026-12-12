CREATE SCHEMA IF NOT EXISTS private;

CREATE TABLE private.ai_requests (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    started_at timestamptz NOT NULL,
    lease_until timestamptz
);
CREATE INDEX ai_requests_user_started ON private.ai_requests (user_id, started_at);
ALTER TABLE private.ai_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.ai_requests FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.acquire_ai_request(
    p_user_id uuid,
    p_minute_limit integer,
    p_day_limit integer,
    p_concurrent_limit integer,
    p_lease_ms integer
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    admitted uuid;
    current_time_at_lock timestamptz;
    minute_count bigint;
    day_count bigint;
    active_count bigint;
BEGIN
    IF p_user_id IS NULL
       OR p_minute_limit IS NULL OR p_minute_limit NOT BETWEEN 1 AND 1000
       OR p_day_limit IS NULL OR p_day_limit NOT BETWEEN 1 AND 10000
       OR p_concurrent_limit IS NULL OR p_concurrent_limit NOT BETWEEN 1 AND 20
       OR p_lease_ms IS NULL OR p_lease_ms NOT BETWEEN 1 AND 180000
    THEN
        RAISE EXCEPTION 'Invalid AI rate limit parameters';
    END IF;

    PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user_id::text, 602519));
    current_time_at_lock := pg_catalog.clock_timestamp();

    DELETE FROM private.ai_requests
    WHERE user_id = p_user_id AND started_at <= current_time_at_lock - interval '24 hours';

    SELECT count(*) FILTER (WHERE started_at > current_time_at_lock - interval '1 minute'),
           count(*),
           count(*) FILTER (WHERE lease_until > current_time_at_lock)
    INTO minute_count, day_count, active_count
    FROM private.ai_requests WHERE user_id = p_user_id;

    IF minute_count >= p_minute_limit OR day_count >= p_day_limit OR active_count >= p_concurrent_limit THEN
        RETURN NULL;
    END IF;

    INSERT INTO private.ai_requests (user_id, started_at, lease_until)
    VALUES (p_user_id, current_time_at_lock, current_time_at_lock + p_lease_ms * interval '1 millisecond')
    RETURNING id INTO admitted;
    RETURN admitted;
END;
$$;

CREATE FUNCTION public.release_ai_request(p_user_id uuid, p_request_id uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
    UPDATE private.ai_requests
    SET lease_until = NULL
    WHERE user_id = p_user_id AND id = p_request_id;
$$;

REVOKE ALL ON FUNCTION public.acquire_ai_request(uuid, integer, integer, integer, integer)
    FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.release_ai_request(uuid, uuid)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.acquire_ai_request(uuid, integer, integer, integer, integer)
    TO service_role;
GRANT EXECUTE ON FUNCTION public.release_ai_request(uuid, uuid)
    TO service_role;
