export type BoardRole = "owner" | "editor" | "viewer";

type BoardPermission =
  | "read"
  | "editCanvas"
  | "generateAI"
  | "summarize"
  | "rename"
  | "delete"
  | "manageMembers";

const rolePermissions: Record<BoardRole, readonly BoardPermission[]> = {
  owner: ["read", "editCanvas", "generateAI", "summarize", "rename", "delete", "manageMembers"],
  editor: ["read", "editCanvas", "generateAI", "summarize"],
  viewer: ["read", "summarize"],
};

export function hasBoardPermission(role: BoardRole | null, permission: BoardPermission): boolean {
  return role !== null && rolePermissions[role].includes(permission);
}

export type { BoardPermission };
