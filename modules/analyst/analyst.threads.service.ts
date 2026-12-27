import type { ChatRequestPayload } from "./analyst.chat-request";
import {
  analystThreadRepository,
  type AnalystThreadRow,
} from "./analyst.threads.repository";
import type {
  AnalystThreadDetail,
  AnalystThreadSummary,
} from "./analyst.types";

const MAX_THREAD_TITLE_LENGTH = 80;
const DEFAULT_THREAD_TITLE = "Percakapan baru";
const THREAD_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type ThreadMessages = ChatRequestPayload["messages"];

export function isValidThreadId(value: string): boolean {
  return THREAD_ID_PATTERN.test(value);
}

export function buildThreadTitle(messages: ThreadMessages): string {
  for (const message of messages) {
    if (message.role !== "user") continue;

    const text = message.parts
      .flatMap((part) =>
        part.type === "text" && typeof part.text === "string"
          ? [part.text]
          : [],
      )
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();

    if (!text) continue;

    if (text.length <= MAX_THREAD_TITLE_LENGTH) return text;
    return `${text.slice(0, MAX_THREAD_TITLE_LENGTH - 1).trimEnd()}…`;
  }

  return DEFAULT_THREAD_TITLE;
}

function serializeSummary(row: AnalystThreadRow): AnalystThreadSummary {
  return {
    id: row.id,
    title: row.title,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export const analystThreadService = {
  async listThreads(userId: number): Promise<AnalystThreadSummary[]> {
    const rows = await analystThreadRepository.listByUser(userId);
    return rows.map(serializeSummary);
  },

  async getThread(
    userId: number,
    threadId: string,
  ): Promise<AnalystThreadDetail | null> {
    const row = await analystThreadRepository.getByIdForUser(threadId, userId);
    if (!row) return null;

    return {
      ...serializeSummary(row),
      messages: row.messages as unknown as AnalystThreadDetail["messages"],
    };
  },

  async createThread(
    userId: number,
    messages: ThreadMessages,
  ): Promise<AnalystThreadSummary | null> {
    const row = await analystThreadRepository.create({
      userId,
      title: buildThreadTitle(messages),
      messages,
    });
    return row ? serializeSummary(row) : null;
  },

  async saveThread(
    userId: number,
    threadId: string,
    messages: ThreadMessages,
  ): Promise<AnalystThreadSummary | null> {
    const row = await analystThreadRepository.updateMessages(
      threadId,
      userId,
      messages,
    );
    return row ? serializeSummary(row) : null;
  },

  async deleteThread(userId: number, threadId: string): Promise<boolean> {
    const row = await analystThreadRepository.deleteByIdForUser(
      threadId,
      userId,
    );
    return Boolean(row);
  },
};
