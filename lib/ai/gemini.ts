import "server-only";

import { setTimeout as delay } from "node:timers/promises";
import { ApiError, GoogleGenAI } from "@google/genai";
import type { AIConfig } from "./config";
import { AIError } from "./errors";
import { parseStructuredResponse, type StructuredSchema } from "./schemas";

let cached: { apiKey: string; client: GoogleGenAI } | undefined;

function getClient(apiKey: string) {
  if (cached?.apiKey !== apiKey) {
    cached = { apiKey, client: new GoogleGenAI({ apiKey, vertexai: false }) };
  }
  return cached.client;
}

function mapProviderError(error: unknown): AIError {
  if (!(error instanceof ApiError)) return new AIError("UNAVAILABLE");
  if (error.status === 404) return new AIError("MODEL_UNAVAILABLE");
  if (error.status === 401 || error.status === 403) return new AIError("NOT_CONFIGURED");
  if (error.status === 408 || error.status === 504) return new AIError("TIMEOUT");
  if (error.status === 429) {
    const exhausted = /per[\s_-]*day|daily|billing|quota[\s_-]*exceeded.*(?:day|project limit)/i.test(error.message);
    return new AIError(exhausted ? "QUOTA_EXHAUSTED" : "PROVIDER_RATE_LIMITED");
  }
  return new AIError("UNAVAILABLE");
}

export async function requestStructured<T>(
  config: AIConfig,
  request: { prompt: string; context?: string; systemInstruction: string; schema: StructuredSchema<T> },
  signal: AbortSignal,
) {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    if (signal.aborted) throw new AIError("TIMEOUT");

    let response;
    try {
      response = await getClient(config.GEMINI_API_KEY).models.generateContent({
        model: config.GEMINI_MODEL,
        contents: request.context === undefined ? request.prompt : [{
          role: "user",
          parts: [{ text: request.prompt }, { text: request.context }],
        }],
        config: {
          systemInstruction: request.systemInstruction,
          responseMimeType: "application/json",
          responseJsonSchema: request.schema.jsonSchema,
          abortSignal: signal,
          automaticContinuation: false,
          httpOptions: { retryOptions: { attempts: 1 } },
        },
      });
    } catch (error) {
      if (signal.aborted) throw new AIError("TIMEOUT");
      if (attempt === 0 && error instanceof ApiError && [502, 503, 529].includes(error.status)) {
        await delay(300, undefined, { signal }).catch(() => { throw new AIError("TIMEOUT"); });
        continue;
      }
      throw mapProviderError(error);
    }

    if (signal.aborted) throw new AIError("TIMEOUT");
    if (response.candidates?.[0]?.finishReason !== "STOP") {
      throw new AIError("INVALID_RESPONSE");
    }
    return parseStructuredResponse(response.text, request.schema);
  }
  throw new AIError("UNAVAILABLE");
}
