"use client";

import { useEffect, useRef, useState, type FormEvent, type RefObject } from "react";
import { ChevronDown, Link2, LockKeyhole, Users } from "lucide-react";
import {
  addMemberAction, listMembersAction, removeMemberAction, updateMemberAction,
} from "@/app/(editor)/boards/[boardId]/member-actions";
import { memberEmail, type MemberEntry, type MemberRole } from "@/lib/board-members/validation";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuRadioGroup, DropdownMenuRadioItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";

const labels = { owner: "Owner", editor: "Editor", viewer: "Viewer" };
const personName = (member: MemberEntry) => member.email ?? "Email unavailable";
type Notice = { error: boolean; text: string };

export function ShareDialog({ boardId }: { boardId: string }) {
  const [open, setOpen] = useState(false);
  const busyRef = useRef(false);
  return (
    <Dialog open={open} onOpenChange={(next) => { if (next || !busyRef.current) setOpen(next); }}>
      <DialogTrigger render={<Button variant="outline" aria-label="Share" className="px-2 sm:px-2.5" />}>
        <Users aria-hidden="true" />
        <span className="hidden sm:inline">Share</span>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader className="pr-8">
          <DialogTitle>Share board</DialogTitle>
          <DialogDescription>
            Manage access for registered accounts. Members can open the canvas once shared access is enabled.
          </DialogDescription>
        </DialogHeader>
        {open && <ShareContent key={boardId} boardId={boardId} busyRef={busyRef} />}
      </DialogContent>
    </Dialog>
  );
}

function ShareContent({ boardId, busyRef }: { boardId: string; busyRef: RefObject<boolean> }) {
  const [roster, setRoster] = useState<MemberEntry[]>([]);
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<MemberRole>("viewer");
  const [notice, setNotice] = useState<Notice>();
  const [removing, setRemoving] = useState<MemberEntry>();
  const [pending, setPending] = useState(false);
  const [reload, setReload] = useState(0);
  const lock = pending || loading || !ready;

  useEffect(() => {
    let current = true;
    listMembersAction(boardId).then((result) => {
      if (!current) return;
      if (result.ok) {
        setRoster(result.data);
        setReady(true);
      } else {
        setReady(false);
        setNotice({ error: true, text: result.message });
      }
    }).catch(() => {
      if (current) {
        setReady(false);
        setNotice({ error: true, text: "Could not load the people with access. Try again." });
      }
    }).finally(() => {
      if (current) setLoading(false);
    });
    return () => { current = false; };
  }, [boardId, reload]);

  function refresh() {
    setLoading(true);
    setReload((number) => number + 1);
  }

  async function mutate(
    action: () => ReturnType<typeof addMemberAction>,
    success: string,
    onSuccess?: () => void,
  ) {
    if (busyRef.current || lock) return;
    busyRef.current = true;
    setPending(true);
    setNotice(undefined);
    try {
      const result = await action();
      if (!result.ok) {
        setNotice({ error: true, text: result.message });
        return;
      }
      onSuccess?.();
      setNotice({ error: false, text: success });
      refresh();
    } catch {
      setNotice({ error: true, text: "Could not update access. Try again." });
    } finally {
      busyRef.current = false;
      setPending(false);
    }
  }

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = memberEmail.safeParse(email);
    if (!parsed.success) {
      setNotice({ error: true, text: "Enter a valid email address." });
      return;
    }
    void mutate(() => addMemberAction({ boardId, email: parsed.data, role }), "Access added.", () => setEmail(""));
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(new URL(`/boards/${boardId}`, window.location.origin).href);
      setNotice({ error: false, text: "Board link copied." });
    } catch {
      setNotice({ error: true, text: "Could not copy the link. Copy it from the address bar." });
    }
  }

  return (
    <>
      <form noValidate onSubmit={add} className="flex flex-wrap items-end gap-2">
        <label className="min-w-44 flex-1 space-y-1.5 font-medium">
          <span>Registered email</span>
          <Input type="email" value={email} onChange={(event) => setEmail(event.target.value)}
            placeholder="name@example.com" autoComplete="off" maxLength={254} disabled={lock} required />
        </label>
        <label className="space-y-1.5 font-medium">
          <span className="block">Role</span>
          <select value={role} onChange={(event) => setRole(event.target.value === "editor" ? "editor" : "viewer")}
            disabled={lock} className="h-8 rounded-lg border border-input bg-popover px-2 text-sm focus-visible:ring-2 focus-visible:ring-ring">
            <option value="viewer">Viewer</option>
            <option value="editor">Editor</option>
          </select>
        </label>
        <Button type="submit" disabled={lock}>{pending ? "Working…" : "Add"}</Button>
      </form>

      <section aria-label="People with access" aria-busy={loading} className="min-w-0 space-y-2">
        <h3 className="font-medium">People with access</h3>
        {loading && <p className="text-muted-foreground" role="status">Loading people with access…</p>}
        {!loading && !ready && <Button variant="outline" onClick={() => { setNotice(undefined); refresh(); }}>Retry list</Button>}
        {ready && (
          <ul className="max-h-56 space-y-1 overflow-y-auto">
            {roster.map((member) => (
              <li key={member.userId} className="flex items-center gap-2 py-1">
                <Avatar aria-hidden="true"><AvatarFallback>{personName(member).slice(0, 2).toUpperCase()}</AvatarFallback></Avatar>
                <span className="min-w-0 flex-1 truncate" title={personName(member)}>{personName(member)}</span>
                {member.role === "owner" ? <span className="text-muted-foreground">Owner</span> : (
                  <DropdownMenu>
                    <DropdownMenuTrigger render={<Button variant="ghost" disabled={lock} aria-label={`Change access for ${personName(member)}`} />}>
                      {labels[member.role]}<ChevronDown aria-hidden="true" />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuRadioGroup value={member.role} onValueChange={(value) => {
                        if ((value === "editor" || value === "viewer") && value !== member.role) {
                          void mutate(() => updateMemberAction({ boardId, userId: member.userId, role: value }), "Role updated.");
                        }
                      }}>
                        <DropdownMenuRadioItem value="editor">Editor</DropdownMenuRadioItem>
                        <DropdownMenuRadioItem value="viewer">Viewer</DropdownMenuRadioItem>
                      </DropdownMenuRadioGroup>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem variant="destructive" onClick={() => setRemoving(member)}>Remove access</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </li>
            ))}
          </ul>
        )}
        {ready && roster.length === 1 && <p className="text-sm text-muted-foreground">No members added yet.</p>}
      </section>

      <div className="flex items-start gap-2 rounded-lg border bg-muted/40 p-3">
        <LockKeyhole aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        <div><p className="font-medium">Restricted access</p><p className="text-muted-foreground">The link does not grant access. The canvas is currently owner-only.</p></div>
      </div>
      {notice && <p role={notice.error ? "alert" : "status"} className={notice.error ? "text-destructive" : "text-muted-foreground"}>{notice.text}</p>}
      <div className="flex flex-wrap justify-between gap-2">
        <Button variant="outline" onClick={() => void copyLink()}><Link2 aria-hidden="true" />Copy board link</Button>
        <DialogClose render={<Button disabled={pending} />}>Done</DialogClose>
      </div>

      <AlertDialog open={Boolean(removing)} onOpenChange={(open) => { if (!open) setRemoving(undefined); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove access?</AlertDialogTitle>
            <AlertDialogDescription>{removing && `Remove ${personName(removing)} from this board?`}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" disabled={lock} onClick={() => {
              if (!removing) return;
              const { userId } = removing;
              setRemoving(undefined);
              void mutate(() => removeMemberAction({ boardId, userId }), "Access removed.");
            }}>Remove member</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
