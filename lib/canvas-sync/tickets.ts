import { SignJWT, jwtVerify } from "jose";
import { z } from "zod";
import type { BoardRole } from "../boards/permissions";

const issuer = "ai-whiteboard";
const algorithm = "HS256";
const lifetime = 60;
const claimsSchema = z.object({
  sub: z.uuid(),
  boardId: z.uuid(),
  role: z.enum(["owner", "editor", "viewer"]),
  accessVersion: z.uuid().nullable(),
  memberId: z.uuid().optional(),
  name: z.string().min(1).max(80).refine((name) => !/[@\p{Cc}\p{Cf}]/u.test(name)).optional(),
  exp: z.number().int(),
});

export const connectAudience = "canvas-sync:connect";
export const deleteAudience = "canvas-sync:delete";
export const memberAudience = "canvas-sync:member";
export type BoardTicketAudience = typeof connectAudience | typeof deleteAudience | typeof memberAudience;

export function ticketKey(secret: string | undefined) {
  const key = new TextEncoder().encode(secret);
  if (key.length < 32) throw new Error("SYNC_TICKET_SECRET must be at least 32 bytes.");
  return key;
}

export async function signBoardTicket(
  key: Uint8Array,
  audience: BoardTicketAudience,
  userId: string,
  boardId: string,
  access: { role: BoardRole; accessVersion: string | null; memberId?: string; name?: string } = { role: "owner", accessVersion: null },
) {
  return new SignJWT({ boardId, ...access })
    .setProtectedHeader({ alg: algorithm, typ: "JWT" })
    .setIssuer(issuer)
    .setAudience(audience)
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${lifetime}s`)
    .sign(key);
}

export async function verifyBoardTicket(
  key: Uint8Array,
  audience: BoardTicketAudience,
  ticket: string,
  boardId: string,
) {
  const { payload } = await jwtVerify(ticket, key, {
    issuer,
    audience,
    algorithms: [algorithm],
    typ: "JWT",
    maxTokenAge: lifetime,
    requiredClaims: ["exp", "sub"],
  });
  const claims = claimsSchema.parse(payload);
  if (claims.boardId !== boardId) throw new Error("Board ticket scope mismatch.");
  if ((claims.role === "owner") !== (claims.accessVersion === null) ||
      (audience !== connectAudience && claims.role !== "owner") ||
      (audience === memberAudience) !== Boolean(claims.memberId)) {
    throw new Error("Invalid board ticket claims.");
  }
  return claims;
}
