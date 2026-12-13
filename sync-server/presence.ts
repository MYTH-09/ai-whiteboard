import { collaboratorColor, type Collaborator } from "../lib/collaboration/identity";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// tldraw 5.7 calls onAfterReceiveMessage on the assembled event, before handling it.
// The hook's declared message type is outbound; narrow the incoming payload here.
export function stampPresence(message: unknown, session: Pick<Collaborator, "userId" | "name" | "role">) {
  if (!isRecord(message) || message.type !== "push" || !Array.isArray(message.presence)) return;
  const [operation, state] = message.presence as unknown[];
  if ((operation !== "put" && operation !== "patch") || !isRecord(state)) {
    delete message.presence;
    return;
  }
  const identity = {
    userId: `user:${session.userId}`,
    userName: session.name,
    color: collaboratorColor(session.userId),
    meta: { role: session.role },
    chatMessage: "",
  };
  message.presence = operation === "put" ? ["put", { ...state, ...identity }] :
    ["patch", { ...state, ...Object.fromEntries(Object.entries(identity).map(([key, value]) => [key, ["put", value]])) }];
}
