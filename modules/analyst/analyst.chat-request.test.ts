import { AppError } from "@/lib/errors";
import {
  MAX_CHAT_BODY_BYTES,
  MAX_CHAT_MESSAGES,
  parseChatRequestBody,
} from "./analyst.chat-request";

const userMessage = {
  id: "m1",
  role: "user",
  parts: [{ type: "text", text: "Halo" }],
};

function expectAppError(
  callback: () => unknown,
  statusCode: number,
): void {
  try {
    callback();
    throw new Error("expected parse to fail");
  } catch (error) {
    expect(error).toBeInstanceOf(AppError);
    expect((error as AppError).statusCode).toBe(statusCode);
  }
}

describe("analyst chat request parser", () => {
  it("accepts user and assistant messages with arbitrary loose part fields", () => {
    const payload = parseChatRequestBody(
      JSON.stringify({
        messages: [
          userMessage,
          {
            id: "m2",
            role: "assistant",
            parts: [
              { type: "text", text: "Halo" },
              { type: "tool-call", toolName: "get_stock_levels", extra: true },
            ],
            metadata: { custom: true },
          },
        ],
      }),
    );

    expect(payload.messages).toHaveLength(2);
    expect(payload.messages[1].role).toBe("assistant");
  });

  it("rejects invalid JSON and unknown top-level shapes", () => {
    expectAppError(() => parseChatRequestBody("{not json"), 400);
    expectAppError(() => parseChatRequestBody(JSON.stringify({})), 400);
  });

  it("rejects system messages and empty message lists", () => {
    expectAppError(
      () =>
        parseChatRequestBody(
          JSON.stringify({
            messages: [{ ...userMessage, role: "system" }],
          }),
        ),
      400,
    );
    expectAppError(
      () => parseChatRequestBody(JSON.stringify({ messages: [] })),
      400,
    );
  });

  it("rejects messages with missing or empty parts", () => {
    expectAppError(
      () =>
        parseChatRequestBody(
          JSON.stringify({
            messages: [{ id: "m1", role: "user", parts: [] }],
          }),
        ),
      400,
    );
    expectAppError(
      () =>
        parseChatRequestBody(
          JSON.stringify({
            messages: [{ id: "m1", role: "user" }],
          }),
        ),
      400,
    );
  });

  it("enforces the maximum message count", () => {
    const messages = Array.from({ length: MAX_CHAT_MESSAGES }, (_, index) => ({
      ...userMessage,
      id: `m${index}`,
    }));

    expect(
      parseChatRequestBody(JSON.stringify({ messages })).messages,
    ).toHaveLength(MAX_CHAT_MESSAGES);

    expectAppError(
      () =>
        parseChatRequestBody(
          JSON.stringify({
            messages: [...messages, { ...userMessage, id: "extra" }],
          }),
        ),
      400,
    );
  });

  it("enforces the byte limit before parsing", () => {
    const oversized = JSON.stringify({
      messages: [
        {
          ...userMessage,
          parts: [{ type: "text", text: "x".repeat(MAX_CHAT_BODY_BYTES) }],
        },
      ],
    });

    expectAppError(() => parseChatRequestBody(oversized), 413);
  });
});
