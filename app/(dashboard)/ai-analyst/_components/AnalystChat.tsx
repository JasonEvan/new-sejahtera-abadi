"use client";

import { useState } from "react";
import { AssistantRuntimeProvider } from "@assistant-ui/react";
import {
  AssistantChatTransport,
  useChatRuntime,
} from "@assistant-ui/ai-sdk";
import {
  Thread,
  type ThreadComponents,
} from "@/components/assistant-ui/elements/thread.aui";

function AnalystWelcome() {
  return (
    <div className="mb-6 flex flex-col gap-2 px-2">
      <p className="text-2xl font-medium tracking-tight">
        Halo, saya AI Analyst
      </p>
      <p className="text-muted-foreground max-w-lg text-sm">
        Tanyakan kondisi bisnis Anda. Integrasi data penjualan, stok, dan
        keuangan akan segera tersedia.
      </p>
    </div>
  );
}

const threadComponents: ThreadComponents = {
  Welcome: AnalystWelcome,
};

export function AnalystChat() {
  const [transport] = useState(
    () => new AssistantChatTransport({ api: "/api/ai-analyst/chat" }),
  );
  const runtime = useChatRuntime({ transport });

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <div className="h-full min-h-0">
        <Thread components={threadComponents} />
      </div>
    </AssistantRuntimeProvider>
  );
}
