import { boardContentMessages } from "@/lib/board-content/schema";

const messages = {
  ...boardContentMessages,
  INVALID_INPUT: "Enter a prompt of 1 to 4,000 characters.",
  UNAUTHENTICATED: "Sign in to use AI.",
  FORBIDDEN: "You do not have access to AI on this board.",
  NOT_CONFIGURED: "AI is not configured.",
  RATE_LIMITED: "Your AI request limit has been reached. Try again later.",
  PROVIDER_RATE_LIMITED: "AI is receiving too many requests. Try again later.",
  QUOTA_EXHAUSTED: "The AI service quota has been reached.",
  MODEL_UNAVAILABLE: "The configured AI model is unavailable.",
  TIMEOUT: "The AI request timed out.",
  INVALID_RESPONSE: "AI returned an invalid response.",
  UNAVAILABLE: "AI is temporarily unavailable.",
} as const;

export type AIErrorCode = keyof typeof messages;

export function isAIErrorCode(value: unknown): value is AIErrorCode {
  return typeof value === "string" && Object.hasOwn(messages, value);
}

export class AIError extends Error {
  constructor(public readonly code: AIErrorCode) {
    super(messages[code]);
    this.name = "AIError";
  }
}
