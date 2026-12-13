import type { BoardRole } from "../boards/permissions";

export type Collaborator = { userId: string; name: string; color: string; role: BoardRole };

const palette = ["#b91c1c", "#a34113", "#766006", "#247044", "#087571", "#1b65ab", "#5553c8", "#853ca2", "#a12d66", "#526173"];

export function collaboratorColor(userId: string) {
  let hash = 2166136261;
  for (const character of userId) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
  return palette[(hash >>> 0) % palette.length];
}

export function collaboratorName(email?: string, metadata?: Record<string, unknown>) {
  for (const value of [metadata?.display_name, metadata?.full_name, metadata?.name, email?.split("@")[0]?.replace(/[._-]+/g, " ")]) {
    if (typeof value !== "string" || value.includes("@")) continue;
    const name = value.replace(/[\p{Cc}\p{Cf}]/gu, "").replace(/\s+/g, " ").trim();
    if (name) return [...name].slice(0, 40).join("");
  }
  return "Collaborator";
}

export function groupCollaborators(self: Collaborator | null, peers: readonly Collaborator[]) {
  const entries = new Map(peers.map((peer) => [peer.userId, peer]));
  if (self) entries.delete(self.userId);
  const sorted = [...entries.values()].sort((a, b) => a.name.localeCompare(b.name) || a.userId.localeCompare(b.userId));
  return self ? [self, ...sorted] : sorted;
}

export function sameCollaborators(a: readonly Collaborator[], b: readonly Collaborator[]) {
  return a.length === b.length && a.every((person, i) =>
    person.userId === b[i].userId && person.name === b[i].name &&
    person.color === b[i].color && person.role === b[i].role);
}
