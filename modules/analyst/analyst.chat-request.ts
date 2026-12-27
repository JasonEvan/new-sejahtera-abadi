import { z } from "zod";
import { AppError } from "@/lib/errors";

export const MAX_CHAT_BODY_BYTES = 256 * 1024;
export const MAX_CHAT_MESSAGES = 40;

const chatMessageSchema = z.looseObject({
  id: z.string().min(1).max(200),
  role: z.enum(["user", "assistant"]),
  parts: z.array(z.looseObject({ type: z.string() })).min(1).max(100),
});

export const chatRequestSchema = z.object({
  messages: z.array(chatMessageSchema).min(1).max(MAX_CHAT_MESSAGES),
});

export type ChatRequestPayload = z.infer<typeof chatRequestSchema>;

export function parseChatRequestBody(rawBody: string): ChatRequestPayload {
  const byteLength = new TextEncoder().encode(rawBody).byteLength;
  if (byteLength > MAX_CHAT_BODY_BYTES) {
    throw new AppError("Request body is too large", 413);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    throw new AppError("Invalid request body", 400);
  }

  const result = chatRequestSchema.safeParse(parsed);
  if (!result.success) {
    throw new AppError("Invalid request body", 400);
  }

  return result.data;
}
