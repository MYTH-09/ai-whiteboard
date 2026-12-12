CREATE TABLE public.board_members (
    board_id uuid NOT NULL REFERENCES public.boards(id) ON DELETE CASCADE,
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    role text NOT NULL CONSTRAINT board_members_role_check CHECK (role IN ('editor', 'viewer')),
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (board_id, user_id)
);

CREATE INDEX board_members_user_id_board_id_idx ON public.board_members (user_id, board_id);

ALTER TABLE public.board_members ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.board_members FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE ON public.board_members TO authenticated;
GRANT INSERT (board_id, user_id, role), UPDATE (role) ON public.board_members TO authenticated;

-- Evaluate membership without reentering the membership policies through boards.
CREATE FUNCTION private.is_current_user_board_member(p_board_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.board_members AS member
        WHERE member.board_id = p_board_id AND member.user_id = (SELECT auth.uid())
    );
$$;

REVOKE ALL ON FUNCTION private.is_current_user_board_member(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.is_current_user_board_member(uuid) TO authenticated;

DROP POLICY boards_select_own ON public.boards;
CREATE POLICY boards_select_accessible ON public.boards
FOR SELECT TO authenticated
USING (owner_id = (SELECT auth.uid()) OR private.is_current_user_board_member(id));

CREATE POLICY board_members_select_visible ON public.board_members
FOR SELECT TO authenticated
USING (
    user_id = (SELECT auth.uid())
    OR EXISTS (SELECT 1 FROM public.boards AS board WHERE board.id = board_members.board_id AND board.owner_id = (SELECT auth.uid()))
);

CREATE POLICY board_members_insert_owned ON public.board_members
FOR INSERT TO authenticated
WITH CHECK (
    EXISTS (SELECT 1 FROM public.boards AS board WHERE board.id = board_members.board_id AND board.owner_id = (SELECT auth.uid()))
);

CREATE POLICY board_members_update_owned ON public.board_members
FOR UPDATE TO authenticated
USING (
    EXISTS (SELECT 1 FROM public.boards AS board WHERE board.id = board_members.board_id AND board.owner_id = (SELECT auth.uid()))
)
WITH CHECK (
    EXISTS (SELECT 1 FROM public.boards AS board WHERE board.id = board_members.board_id AND board.owner_id = (SELECT auth.uid()))
);

CREATE POLICY board_members_delete_owned ON public.board_members
FOR DELETE TO authenticated
USING (
    EXISTS (SELECT 1 FROM public.boards AS board WHERE board.id = board_members.board_id AND board.owner_id = (SELECT auth.uid()))
);

-- Ownership is immutable, so the membership invariant does not race a transfer.
CREATE FUNCTION private.prevent_board_owner_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    IF NEW.owner_id IS DISTINCT FROM OLD.owner_id THEN
        RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Board ownership cannot change';
    END IF;
    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.prevent_board_owner_change() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER boards_prevent_owner_change
BEFORE UPDATE OF owner_id ON public.boards
FOR EACH ROW EXECUTE FUNCTION private.prevent_board_owner_change();

CREATE FUNCTION private.prevent_owner_membership()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF EXISTS (SELECT 1 FROM public.boards WHERE id = NEW.board_id AND owner_id = NEW.user_id) THEN
        RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Board owners cannot have membership records';
    END IF;
    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.prevent_owner_membership() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER board_members_prevent_owner_membership
BEFORE INSERT OR UPDATE OF board_id, user_id ON public.board_members
FOR EACH ROW EXECUTE FUNCTION private.prevent_owner_membership();
