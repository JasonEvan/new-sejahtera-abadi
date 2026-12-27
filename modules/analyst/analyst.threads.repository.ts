import { ai_analyst_threads } from "@/drizzle/schema";
import db from "@/lib/drizzle";
import { and, desc, eq } from "drizzle-orm";
import type { ChatRequestPayload } from "./analyst.chat-request";

type StoredMessages = ChatRequestPayload["messages"];

const summaryColumns = {
  id: ai_analyst_threads.id,
  title: ai_analyst_threads.title,
  createdAt: ai_analyst_threads.created_at,
  updatedAt: ai_analyst_threads.updated_at,
};

export type AnalystThreadRow = {
  id: string;
  title: string;
  createdAt: Date;
  updatedAt: Date;
};

export type AnalystThreadDetailRow = AnalystThreadRow & {
  messages: StoredMessages;
};

export const analystThreadRepository = {
  listByUser(userId: number, limit = 50): Promise<AnalystThreadRow[]> {
    return db
      .select(summaryColumns)
      .from(ai_analyst_threads)
      .where(eq(ai_analyst_threads.user_id, userId))
      .orderBy(desc(ai_analyst_threads.updated_at))
      .limit(limit);
  },

  async getByIdForUser(
    threadId: string,
    userId: number,
  ): Promise<AnalystThreadDetailRow | undefined> {
    const rows = await db
      .select({ ...summaryColumns, messages: ai_analyst_threads.messages })
      .from(ai_analyst_threads)
      .where(
        and(
          eq(ai_analyst_threads.id, threadId),
          eq(ai_analyst_threads.user_id, userId),
        ),
      )
      .limit(1);

    const row = rows[0];
    if (!row) return undefined;

    return {
      ...row,
      messages: row.messages as StoredMessages,
    };
  },

  async create({
    userId,
    title,
    messages,
  }: {
    userId: number;
    title: string;
    messages: StoredMessages;
  }): Promise<AnalystThreadRow | undefined> {
    const [row] = await db
      .insert(ai_analyst_threads)
      .values({
        user_id: userId,
        title,
        messages: messages as unknown[],
      })
      .returning(summaryColumns);

    return row;
  },

  async updateMessages(
    threadId: string,
    userId: number,
    messages: StoredMessages,
  ): Promise<AnalystThreadRow | undefined> {
    const [row] = await db
      .update(ai_analyst_threads)
      .set({
        messages: messages as unknown[],
        updated_at: new Date(),
      })
      .where(
        and(
          eq(ai_analyst_threads.id, threadId),
          eq(ai_analyst_threads.user_id, userId),
        ),
      )
      .returning(summaryColumns);

    return row;
  },

  async deleteByIdForUser(
    threadId: string,
    userId: number,
  ): Promise<{ id: string } | undefined> {
    const [row] = await db
      .delete(ai_analyst_threads)
      .where(
        and(
          eq(ai_analyst_threads.id, threadId),
          eq(ai_analyst_threads.user_id, userId),
        ),
      )
      .returning({ id: ai_analyst_threads.id });

    return row;
  },
};
