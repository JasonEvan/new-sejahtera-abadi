"use client";

import { useState, type PropsWithChildren } from "react";
import {
  AssistantRuntimeProvider,
  AuiConfig,
  Suggestions,
  useAuiState,
  type SuggestionConfig,
} from "@assistant-ui/react";
import { useChatRuntime } from "@assistant-ui/ai-sdk";
import {
  Banknote,
  Bot,
  Database,
  LockKeyhole,
  ShieldCheck,
  SquarePen,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Thread,
  type ThreadComponents,
  type ThreadGroupPart,
} from "@/components/assistant-ui/elements/thread.aui";
import { AnalystToolFallback } from "./AnalystToolFallback";
import { createAnalystTransport } from "./analyst-transport";

function AnalystWelcome() {
  return (
    <div className="mb-5 flex flex-col items-start gap-3 px-2">
      <div className="bg-primary/10 text-primary flex size-10 items-center justify-center rounded-xl">
        <Bot className="size-5" />
      </div>
      <div className="space-y-1">
        <p className="text-2xl font-semibold tracking-tight">
          Halo, saya AI Analyst
        </p>
        <p className="text-muted-foreground max-w-xl text-sm leading-relaxed">
          Tanyakan kondisi penjualan, piutang, utang, stok, atau performa bisnis
          Anda. Saya membaca data langsung dari sistem sesuai izin akses akun
          Anda.
        </p>
      </div>
      <div className="text-muted-foreground flex flex-wrap gap-2 text-xs">
        <span className="bg-muted/60 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1">
          <ShieldCheck className="size-3.5" />
          Read-only
        </span>
        <span className="bg-muted/60 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1">
          <Database className="size-3.5" />
          Data langsung dari sistem
        </span>
        <span className="bg-muted/60 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1">
          <Banknote className="size-3.5" />
          Format IDR
        </span>
      </div>
    </div>
  );
}

function ComposerHint() {
  return (
    <span className="text-muted-foreground flex items-center gap-1.5 px-1 text-xs">
      <LockKeyhole className="size-3.5" />
      <span className="hidden sm:inline">Read-only · sesuai izin akses</span>
      <span className="sm:hidden">Read-only</span>
    </span>
  );
}

function AnalystToolGroup({
  children,
}: PropsWithChildren<{ group: ThreadGroupPart }>) {
  return <div className="flex flex-col gap-0.5">{children}</div>;
}

const threadComponents: ThreadComponents = {
  Welcome: AnalystWelcome,
  ToolFallback: AnalystToolFallback,
  ToolGroup: AnalystToolGroup,
  ComposerExtra: ComposerHint,
};

function AnalystHeader({ onReset }: { onReset: () => void }) {
  const isEmpty = useAuiState((s) => s.thread.isEmpty);
  const isRunning = useAuiState((s) => s.thread.isRunning);

  return (
    <header className="flex shrink-0 items-center justify-between gap-3 border-b border-border/70 px-4 py-2.5">
      <div className="flex min-w-0 items-center gap-2.5">
        <div className="bg-primary/10 text-primary flex size-8 shrink-0 items-center justify-center rounded-lg">
          <Bot className="size-4" />
        </div>
        <div className="min-w-0">
          <p className="text-sm leading-tight font-semibold">AI Analyst</p>
          <p className="text-muted-foreground hidden truncate text-xs sm:block">
            Read-only · hasil sesuai izin akses Anda
          </p>
        </div>
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-8 shrink-0 gap-1.5 text-xs"
        onClick={onReset}
        disabled={isEmpty || isRunning}
        title="Mulai percakapan baru"
      >
        <SquarePen className="size-3.5" />
        <span className="hidden sm:inline">Chat baru</span>
        <span className="sm:hidden">Baru</span>
      </Button>
    </header>
  );
}

function AnalystSession({
  suggestions,
  onReset,
}: {
  suggestions: SuggestionConfig[];
  onReset: () => void;
}) {
  const [transport] = useState(createAnalystTransport);
  const runtime = useChatRuntime({ transport });
  const config = AuiConfig({ suggestions: Suggestions(suggestions) });

  return (
    <AssistantRuntimeProvider runtime={runtime} config={config}>
      <div className="flex h-full min-h-0 flex-col">
        <AnalystHeader onReset={onReset} />
        <div className="min-h-0 flex-1">
          <Thread components={threadComponents} />
        </div>
      </div>
    </AssistantRuntimeProvider>
  );
}

export function AnalystChat({
  suggestions,
}: {
  suggestions: SuggestionConfig[];
}) {
  const [sessionKey, setSessionKey] = useState(0);

  return (
    <AnalystSession
      key={sessionKey}
      suggestions={suggestions}
      onReset={() => setSessionKey((key) => key + 1)}
    />
  );
}
