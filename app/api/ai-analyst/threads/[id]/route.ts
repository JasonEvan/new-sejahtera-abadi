import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { withErrorHandler } from "@/lib/withErrorHandler";
import { parseChatRequestBody } from "@/modules/analyst/analyst.chat-request";
import {
  analystThreadService,
  isValidThreadId,
} from "@/modules/analyst/analyst.threads.service";

type ThreadRouteContext = { params: Promise<{ id: string }> };

export const GET = withErrorHandler(
  async (_request: NextRequest, { params }: ThreadRouteContext) => {
    const session = await getSession();

    if (!session) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    if (!session.permissions?.includes("ai.analyst.view")) {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }

    const { id } = await params;
    if (!isValidThreadId(id)) {
      throw new AppError("Percakapan tidak ditemukan", 404);
    }

    const data = await analystThreadService.getThread(Number(session.id), id);
    if (!data) {
      throw new AppError("Percakapan tidak ditemukan", 404);
    }

    return NextResponse.json({ data });
  },
);

export const PUT = withErrorHandler(
  async (request: NextRequest, { params }: ThreadRouteContext) => {
    const session = await getSession();

    if (!session) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    if (!session.permissions?.includes("ai.analyst.view")) {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }

    const { id } = await params;
    if (!isValidThreadId(id)) {
      throw new AppError("Percakapan tidak ditemukan", 404);
    }

    const rawBody = await request.text().catch(() => {
      throw new AppError("Invalid request body", 400);
    });
    const { messages } = parseChatRequestBody(rawBody);

    const data = await analystThreadService.saveThread(
      Number(session.id),
      id,
      messages,
    );
    if (!data) {
      throw new AppError("Percakapan tidak ditemukan", 404);
    }

    return NextResponse.json({ data });
  },
);

export const DELETE = withErrorHandler(
  async (_request: NextRequest, { params }: ThreadRouteContext) => {
    const session = await getSession();

    if (!session) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    if (!session.permissions?.includes("ai.analyst.view")) {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }

    const { id } = await params;
    if (!isValidThreadId(id)) {
      throw new AppError("Percakapan tidak ditemukan", 404);
    }

    const deleted = await analystThreadService.deleteThread(
      Number(session.id),
      id,
    );
    if (!deleted) {
      throw new AppError("Percakapan tidak ditemukan", 404);
    }

    return NextResponse.json({ message: "Percakapan dihapus" });
  },
);
