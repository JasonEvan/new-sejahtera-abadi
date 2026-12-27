import { handleChatStream } from "@mastra/ai-sdk";
import { RequestContext } from "@mastra/core/request-context";
import { createUIMessageStreamResponse, type UIMessage } from "ai";
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { handleError } from "@/lib/handleError";
import { mastra } from "@/mastra";
import { ANALYST_AGENT_ID } from "@/mastra/agents/analyst.agent";
import { MAX_CHAT_BODY_BYTES, parseChatRequestBody } from "@/modules/analyst/analyst.chat-request";
import type { AnalystRequestContext } from "@/modules/analyst/analyst.context";
import { checkAnalystRateLimit } from "@/modules/analyst/analyst.rate-limit";
import { companyRepository } from "@/modules/company/company.repository";

export const maxDuration = 120;

const REQUEST_TIMEOUT_MS = 100_000;
const MAX_AGENT_STEPS = 6;
const MAX_OUTPUT_TOKENS = 4096;

function describeError(error: unknown) {
  if (error instanceof Error) {
    return { name: error.name, message: error.message };
  }
  return { name: "UnknownError", message: String(error) };
}

export async function POST(request: NextRequest) {
  let userId: number | undefined;

  try {
    const session = await getSession();

    if (!session) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    if (!session.permissions?.includes("ai.analyst.view")) {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }

    userId = Number(session.id);

    const rateLimit = checkAnalystRateLimit(userId);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: "Terlalu banyak permintaan. Silakan coba lagi sebentar lagi." },
        {
          status: 429,
          headers: {
            "Retry-After": String(rateLimit.retryAfterSeconds),
            "X-RateLimit-Limit": String(rateLimit.limit),
            "X-RateLimit-Remaining": "0",
          },
        },
      );
    }

    const contentLength = Number(request.headers.get("content-length") ?? "0");
    if (contentLength > MAX_CHAT_BODY_BYTES) {
      throw new AppError("Request body is too large", 413);
    }

    const rawBody = await request.text().catch(() => {
      throw new AppError("Invalid request body", 400);
    });
    const { messages } = parseChatRequestBody(rawBody);

    if (!process.env.GROQ_API_KEY) {
      throw new AppError(
        "AI Analyst is not configured: GROQ_API_KEY is missing",
        503,
      );
    }

    const settings = await companyRepository.getSettings();
    const requestContext = new RequestContext<AnalystRequestContext>();
    requestContext.set("user-id", userId);
    requestContext.set("permissions", session.permissions ?? []);
    requestContext.set("timezone", settings.timezone);

    const timeoutSignal = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
    const abortSignal = AbortSignal.any([request.signal, timeoutSignal]);

    const stream = await handleChatStream({
      mastra,
      agentId: ANALYST_AGENT_ID,
      version: "v7",
      defaultOptions: {
        maxSteps: MAX_AGENT_STEPS,
        modelSettings: {
          temperature: 0.2,
          maxOutputTokens: MAX_OUTPUT_TOKENS,
        },
      },
      params: {
        messages: messages as unknown as UIMessage[],
        requestContext,
        abortSignal,
      },
      onError: (error) => {
        console.error("[ai-analyst] stream error", {
          userId,
          ...describeError(error),
        });
        return "Maaf, AI Analyst gagal memproses permintaan. Silakan coba lagi.";
      },
    });

    return createUIMessageStreamResponse({ stream });
  } catch (error) {
    if (error instanceof AppError) {
      return handleError(error);
    }

    console.error("[ai-analyst] request error", {
      userId,
      ...describeError(error),
    });
    return NextResponse.json(
      { error: "AI Analyst gagal memproses permintaan." },
      { status: 500 },
    );
  }
}
