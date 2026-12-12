-- Create the boards table.

CREATE TABLE public.boards (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    owner_id UUID NOT NULL
        REFERENCES auth.users(id)
        ON DELETE CASCADE,

    title TEXT NOT NULL DEFAULT 'Untitled Board',

    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT boards_title_length_check
        CHECK (
            char_length(btrim(title)) BETWEEN 1 AND 100
        )
);


-- Optimize dashboard queries.

CREATE INDEX boards_owner_updated_at_idx
ON public.boards (owner_id, updated_at DESC);


-- Automatically update the updated_at timestamp.

CREATE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;


-- Execute the timestamp function before updating a board.

CREATE TRIGGER boards_set_updated_at
BEFORE UPDATE ON public.boards
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();


-- Enable Row Level Security immediately.

ALTER TABLE public.boards
ENABLE ROW LEVEL SECURITY;


-- Explicitly configure application-level permissions.

REVOKE ALL ON TABLE public.boards
FROM anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE
ON TABLE public.boards
TO authenticated;