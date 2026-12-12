import { z } from "zod";
import { boardIdSchema } from "@/lib/boards/validation";

const memberRole = z.enum(["editor", "viewer"]);
export type MemberRole = z.infer<typeof memberRole>;

export const memberEmail = z.string().trim().toLowerCase().max(254).pipe(z.email());
export const addMemberInput = z.object({ boardId: boardIdSchema, email: memberEmail, role: memberRole });
export const removeMemberInput = z.object({ boardId: boardIdSchema, userId: z.uuid() });
export const updateMemberInput = removeMemberInput.extend({ role: memberRole });

export type MemberEntry = { userId: string; email: string | null; role: MemberRole | "owner" };
