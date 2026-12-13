import { expect, it } from "vitest";
import { collaboratorColor, collaboratorName, groupCollaborators, sameCollaborators } from "@/lib/collaboration/identity";
import { stampPresence } from "@/sync-server/presence";

const owner = { userId: "550e8400-e29b-41d4-a716-446655440000", name: "Owner Name", role: "owner" as const,
  color: collaboratorColor("550e8400-e29b-41d4-a716-446655440000") };
const viewer = { userId: "550e8400-e29b-41d4-a716-446655440001", name: "Viewer Name", role: "viewer" as const,
  color: collaboratorColor("550e8400-e29b-41d4-a716-446655440001") };

it("normalizes display names without leaking addresses and assigns predictable colors", () => {
  expect(collaboratorName("alternate@example.test", { display_name: "  Jo   Doe \u202E" })).toBe("Jo Doe");
  expect(collaboratorName("first.last@example.test", { name: "private@example.test" })).toBe("first last");
  expect(collaboratorName()).toBe("Collaborator");
  expect(owner.color).toBe(collaboratorColor(owner.userId));
  expect(viewer.color).not.toBe(owner.color);
});

it("deduplicates reconnects and multiple sessions and notices role or membership changes", () => {
  const joined = groupCollaborators(owner, [viewer, { ...viewer }, { ...owner }]);
  const oneTabLeft = groupCollaborators(owner, [{ ...viewer }]);
  expect(joined).toEqual([owner, viewer]);
  expect(sameCollaborators(joined, oneTabLeft)).toBe(true);
  expect(sameCollaborators(joined, groupCollaborators(owner, []))).toBe(false);
  expect(sameCollaborators(joined, groupCollaborators(owner, [{ ...viewer, role: "editor" }]))).toBe(false);
});

it("stamps client identity fields and clears unexpected presence attributes without changing the document diff", () => {
  const diff = { "shape:test": ["remove"] };
  const push = { type: "push", diff, presence: ["patch", {
    userId: ["put", `user:${owner.userId}`], chatMessage: ["put", "spoof"], meta: ["put", { role: "owner", private: true }],
    cursor: ["put", { x: 2, y: 1 }],
  }] };
  stampPresence(push, viewer);
  expect(push.diff).toBe(diff);
  expect(push.presence).toEqual(["patch", {
    userId: ["put", `user:${viewer.userId}`], userName: ["put", viewer.name], color: ["put", viewer.color],
    chatMessage: ["put", ""], meta: ["put", { role: "viewer" }], cursor: ["put", { x: 2, y: 1 }],
  }]);
});
