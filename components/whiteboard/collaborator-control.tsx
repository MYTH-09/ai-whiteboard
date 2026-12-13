"use client";

import { Popover } from "@base-ui/react/popover";
import { Users } from "lucide-react";
import { useMemo } from "react";
import { computed, createUserId, useValue, type Editor } from "tldraw";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { groupCollaborators, sameCollaborators, type Collaborator } from "@/lib/collaboration/identity";
import { isCanvasOnline } from "./ai/insert-result";

const roleLabels = { owner: "Owner", editor: "Editor", viewer: "Viewer" };

function initials(name: string) {
  return name.split(" ").slice(0, 2).map((part) => [...part][0]).join("").toUpperCase();
}

function CollaboratorAvatar({ person }: { person: Collaborator }) {
  return (
    <Avatar size="sm" aria-hidden="true" className="ring-2 ring-card">
      <AvatarFallback style={{ backgroundColor: person.color }} className="font-medium text-white">
        {initials(person.name)}
      </AvatarFallback>
    </Avatar>
  );
}

export function CollaboratorControl({ editor, self }: { editor: Editor | null; self: Collaborator }) {
  const rosterSignal = useMemo(() => computed("connected collaborator identities", () => {
    if (!editor || !isCanvasOnline(editor)) return [];
    const local = self.role === "owner" ? self : {
      ...self, role: editor.getIsReadonly() ? "viewer" as const : "editor" as const,
    };
    const peers = editor.store.query.records("instance_presence").get().flatMap<Collaborator>((presence) => {
      const role = presence.meta.role;
      if (role !== "owner" && role !== "editor" && role !== "viewer") return [];
      return [{ userId: presence.userId.slice("user:".length), name: presence.userName, color: presence.color, role }];
    });
    return groupCollaborators(local, peers);
  }, { isEqual: sameCollaborators }), [editor, self]);
  const roster = useValue(rosterSignal);
  const count = roster.length;

  return (
    <Popover.Root>
      <Popover.Trigger render={<Button variant="outline" className="gap-1.5 px-2" />}
        aria-label={`Collaborators (${count} online)`}>
        {count === 0 ? <Users aria-hidden="true" /> :
          <span aria-hidden="true" className="flex items-center -space-x-1">
            {roster.slice(0, 3).map((person, index) => (
              <span key={person.userId} className={index > 0 ? "hidden sm:inline-flex" : "inline-flex"}>
                <CollaboratorAvatar person={person} />
              </span>
            ))}
          </span>}
        <span className="tabular-nums" aria-hidden="true">
          {count}
          {count > 1 && <span className="ml-1 text-muted-foreground sm:hidden">+{count - 1}</span>}
          {count > 3 && <span className="ml-1 hidden text-muted-foreground sm:inline">+{count - 3}</span>}
        </span>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner sideOffset={8} align="end" collisionPadding={12} className="z-50">
          <Popover.Popup className="w-64 max-w-[calc(100vw-1.5rem)] rounded-xl border bg-popover p-3 text-sm text-popover-foreground shadow-md outline-none">
            <Popover.Title className="font-medium">Collaborators</Popover.Title>
            <Popover.Description className="text-xs text-muted-foreground">{count} online</Popover.Description>
            {count === 0 ? <p className="mt-3 text-muted-foreground">Waiting for the canvas connection.</p> : (
              <ul aria-label="Online collaborators" className="mt-2 max-h-64 space-y-1 overflow-y-auto">
                {roster.map((person) => (
                  <li key={person.userId} className="flex items-center gap-2 rounded-md px-1 py-1.5">
                    <CollaboratorAvatar person={person} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium" title={person.name}>{person.name}{person.userId === self.userId && " (you)"}</p>
                      <p className="text-xs text-muted-foreground">{roleLabels[person.role]} · Online</p>
                    </div>
                    {person.userId !== self.userId && <Popover.Close render={<Button variant="ghost" size="xs" />}
                      aria-label={`Follow ${person.name}`} onClick={() => editor?.startFollowingUser(createUserId(person.userId))}>Follow</Popover.Close>}
                  </li>
                ))}
              </ul>
            )}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
