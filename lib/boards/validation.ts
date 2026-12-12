import { z } from "zod";

export const boardIdSchema = z.uuid("Invalid board ID");

export const boardTitleSchema = z
  .string()
  .trim()
  .min(1, "Board title is required")
  .max(100, "Board title must not exceed 100 characters");

export const createBoardSchema = z.object({
  title: boardTitleSchema,
});

export const renameBoardSchema = z.object({
  boardId: boardIdSchema,
  title: boardTitleSchema,
});

export const deleteBoardSchema = z.object({
  boardId: boardIdSchema,
});

export type CreateBoardInput = z.infer<typeof createBoardSchema>;

export type RenameBoardInput = z.infer<typeof renameBoardSchema>;

export type DeleteBoardInput = z.infer<typeof deleteBoardSchema>;
