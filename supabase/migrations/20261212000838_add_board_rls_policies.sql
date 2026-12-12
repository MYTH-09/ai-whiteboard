-- Allow users to read their own boards.

CREATE POLICY boards_select_own
ON public.boards
FOR SELECT
TO authenticated
USING (
    owner_id = (SELECT auth.uid())
);


-- Allow users to create boards for themselves.

CREATE POLICY boards_insert_own
ON public.boards
FOR INSERT
TO authenticated
WITH CHECK (
    owner_id = (SELECT auth.uid())
);


-- Allow users to update their own boards.

CREATE POLICY boards_update_own
ON public.boards
FOR UPDATE
TO authenticated
USING (
    owner_id = (SELECT auth.uid())
)
WITH CHECK (
    owner_id = (SELECT auth.uid())
);


-- Allow users to delete their own boards.

CREATE POLICY boards_delete_own
ON public.boards
FOR DELETE
TO authenticated
USING (
    owner_id = (SELECT auth.uid())
);


-- Restrict which columns application users can write.

REVOKE INSERT, UPDATE
ON TABLE public.boards
FROM authenticated;

GRANT INSERT (owner_id, title)
ON TABLE public.boards
TO authenticated;

GRANT UPDATE (title)
ON TABLE public.boards
TO authenticated;