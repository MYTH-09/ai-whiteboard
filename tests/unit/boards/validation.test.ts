import { describe, expect, it } from "vitest";

import {
  createBoardSchema,
  deleteBoardSchema,
  renameBoardSchema,
} from "@/lib/boards/validation";

const validId = "550e8400-e29b-41d4-a716-446655440000";

describe("createBoardSchema", () => {
  it("accepts a valid title", () => {
    const result = createBoardSchema.safeParse({
      title: "System architecture",
    });

    expect(result.success).toBe(true);
  });

  it("trims surrounding whitespace", () => {
    const result = createBoardSchema.parse({
      title: "  My board  ",
    });

    expect(result.title).toBe("My board");
  });

  it("rejects an empty title", () => {
    expect(
      createBoardSchema.safeParse({
        title: "",
      }).success,
    ).toBe(false);
  });

  it("rejects whitespace-only titles", () => {
    expect(
      createBoardSchema.safeParse({
        title: "   ",
      }).success,
    ).toBe(false);
  });

  it("accepts a one-character title", () => {
    expect(
      createBoardSchema.safeParse({
        title: "A",
      }).success,
    ).toBe(true);
  });

  it("accepts a 100-character title", () => {
    expect(
      createBoardSchema.safeParse({
        title: "A".repeat(100),
      }).success,
    ).toBe(true);
  });

  it("rejects a 101-character title", () => {
    expect(
      createBoardSchema.safeParse({
        title: "A".repeat(101),
      }).success,
    ).toBe(false);
  });

  it("rejects a missing title", () => {
    expect(createBoardSchema.safeParse({}).success).toBe(false);
  });

  it("rejects a non-string title", () => {
    expect(
      createBoardSchema.safeParse({
        title: 123,
      }).success,
    ).toBe(false);
  });

  it("does not accept client-controlled ownership", () => {
    const result = createBoardSchema.parse({
      title: "My board",
      owner_id: validId,
    });

    expect(result).not.toHaveProperty("owner_id");
  });
});

describe("renameBoardSchema", () => {
  it("accepts a valid ID and title", () => {
    expect(
      renameBoardSchema.safeParse({
        boardId: validId,
        title: "Updated title",
      }).success,
    ).toBe(true);
  });

  it("rejects an invalid UUID", () => {
    expect(
      renameBoardSchema.safeParse({
        boardId: "invalid-id",
        title: "Updated title",
      }).success,
    ).toBe(false);
  });

  it("rejects an invalid title", () => {
    expect(
      renameBoardSchema.safeParse({
        boardId: validId,
        title: "",
      }).success,
    ).toBe(false);
  });

  it("rejects a missing board ID", () => {
    expect(
      renameBoardSchema.safeParse({
        title: "Updated title",
      }).success,
    ).toBe(false);
  });
});

describe("deleteBoardSchema", () => {
  it("accepts a valid board ID", () => {
    expect(
      deleteBoardSchema.safeParse({
        boardId: validId,
      }).success,
    ).toBe(true);
  });

  it("rejects an invalid board ID", () => {
    expect(
      deleteBoardSchema.safeParse({
        boardId: "123",
      }).success,
    ).toBe(false);
  });

  it("rejects a missing board ID", () => {
    expect(deleteBoardSchema.safeParse({}).success).toBe(false);
  });
});
