import type { UIMessage } from "ai";
import type {
  AnalystThreadDetail,
  AnalystThreadSummary,
} from "@/modules/analyst/analyst.types";

export const ANALYST_THREADS_QUERY_KEY = ["ai-analyst", "threads"] as const;

async function expectOk(response: Response): Promise<void> {
  if (response.ok) return;

  const body = (await response.json().catch(() => null)) as {
    error?: string;
    message?: string;
  } | null;
  throw new Error(body?.error ?? body?.message ?? "Permintaan gagal diproses");
}

async function readData<T>(response: Response): Promise<T> {
  await expectOk(response);
  const body = (await response.json()) as { data: T };
  return body.data;
}

export async function fetchAnalystThreads(): Promise<AnalystThreadSummary[]> {
  return readData(await fetch("/api/ai-analyst/threads", { method: "GET" }));
}

export async function fetchAnalystThread(
  id: string,
): Promise<AnalystThreadDetail> {
  return readData(
    await fetch(`/api/ai-analyst/threads/${encodeURIComponent(id)}`, {
      method: "GET",
    }),
  );
}

export async function createAnalystThread(
  messages: UIMessage[],
): Promise<AnalystThreadSummary> {
  return readData(
    await fetch("/api/ai-analyst/threads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages }),
    }),
  );
}

export async function saveAnalystThread(
  id: string,
  messages: UIMessage[],
): Promise<AnalystThreadSummary> {
  return readData(
    await fetch(`/api/ai-analyst/threads/${encodeURIComponent(id)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages }),
    }),
  );
}

export async function deleteAnalystThread(id: string): Promise<void> {
  await expectOk(
    await fetch(`/api/ai-analyst/threads/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
  );
}
