import { SignJWT, jwtVerify } from "jose";
import { z } from "zod";

const issuer = "ai-whiteboard";
const algorithm = "HS256";
const lifetime = 60;
const claimsSchema = z.object({
  sub: z.uuid(),
  boardId: z.uuid(),
  role: z.literal("owner"),
  exp: z.number().int(),
});

export const connectAudience = "canvas-sync:connect";
export const deleteAudience = "canvas-sync:delete";
type Audience = typeof connectAudience | typeof deleteAudience;

export function ticketKey(secret: string | undefined) {
  const key = new TextEncoder().encode(secret);
  if (key.length < 32) throw new Error("SYNC_TICKET_SECRET must be at least 32 bytes.");
  return key;
}

export async function signBoardTicket(
  key: Uint8Array,
  audience: Audience,
  userId: string,
  boardId: string,
) {
  return new SignJWT({ boardId, role: "owner" })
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
  audience: Audience,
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
  return claims;
}
