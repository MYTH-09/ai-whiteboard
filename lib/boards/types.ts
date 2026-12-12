import type { Database } from "@/types/database";

export type Board = Database["public"]["Tables"]["boards"]["Row"];

export type BoardInsert = Database["public"]["Tables"]["boards"]["Insert"];

export type BoardUpdate = Database["public"]["Tables"]["boards"]["Update"];

export type BoardActionState = {
  status: "idle" | "success" | "error";
  message?: string;
  boardId?: string;
  fieldErrors?: {
    title?: string[];
    boardId?: string[];
  };
};

export const initialBoardActionState: BoardActionState = {
  status: "idle",
};
