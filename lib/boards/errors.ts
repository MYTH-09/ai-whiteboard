export type BoardErrorCode =
  | "UNAUTHENTICATED"
  | "NOT_FOUND"
  | "INVALID_INPUT"
  | "DATABASE_ERROR";

export class BoardError extends Error {
  constructor(
    public readonly code: BoardErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "BoardError";
  }
}
