import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { withErrorHandler } from "@/lib/withErrorHandler";
import { parseChatRequestBody } from "@/modules/analyst/analyst.chat-request";
import { analystThreadService } from "@/modules/analyst/analyst.threads.service";

export const GET = withErrorHandler(async () => {
  const session = await getSession();

  if (!session) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  if (!session.permissions?.includes("ai.analyst.view")) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const data = await analystThreadService.listThreads(Number(session.id));
  return NextResponse.json({ data });
});

export const POST = withErrorHandler(async (request: NextRequest) => {
  const session = await getSession();

  if (!session) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  if (!session.permissions?.includes("ai.analyst.view")) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const rawBody = await request.text().catch(() => {
    throw new AppError("Invalid request body", 400);
  });
  const { messages } = parseChatRequestBody(rawBody);

  const data = await analystThreadService.createThread(
    Number(session.id),
    messages,
  );

  return NextResponse.json({ data }, { status: 201 });
});
