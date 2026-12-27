import { handleChatStream } from "@mastra/ai-sdk";
import { RequestContext } from "@mastra/core/request-context";
import { createUIMessageStreamResponse, type UIMessage } from "ai";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { handleError } from "@/lib/handleError";
import { validate } from "@/lib/zod";
import { mastra } from "@/mastra";
import { ANALYST_AGENT_ID } from "@/mastra/agents/analyst.agent";
import type { AnalystRequestContext } from "@/modules/analyst/analyst.context";
import { companyRepository } from "@/modules/company/company.repository";

export const maxDuration = 60;

const MAX_MESSAGES = 40;

const chatMessageSchema = z.looseObject({
  id: z.string().min(1).max(200),
  role: z.enum(["user", "assistant"]),
  parts: z.array(z.looseObject({ type: z.string() })).min(1),
});

const chatRequestSchema = z.object({
  messages: z.array(chatMessageSchema).min(1).max(MAX_MESSAGES),
});

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();

    if (!session) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    if (!session.permissions?.includes("ai.analyst.view")) {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }

    const body = await request.json().catch(() => {
      throw new AppError("Invalid request body", 400);
    });
    const { messages } = validate(body, chatRequestSchema) as z.infer<
      typeof chatRequestSchema
    >;

    if (!process.env.GROQ_API_KEY) {
      throw new AppError(
        "AI Analyst is not configured: GROQ_API_KEY is missing",
        503,
      );
    }

    const settings = await companyRepository.getSettings();
    const requestContext = new RequestContext<AnalystRequestContext>();
    requestContext.set("user-id", Number(session.id));
    requestContext.set("permissions", session.permissions ?? []);
    requestContext.set("timezone", settings.timezone);

    const stream = await handleChatStream({
      mastra,
      agentId: ANALYST_AGENT_ID,
      version: "v7",
      params: {
        messages: messages as unknown as UIMessage[],
        requestContext,
        abortSignal: request.signal,
      },
      onError: (error) => {
        console.error("AI Analyst stream error:", error);
        return "Maaf, AI Analyst gagal memproses permintaan. Silakan coba lagi.";
      },
    });

    return createUIMessageStreamResponse({ stream });
  } catch (error) {
    return handleError(error);
  }
}
