"use client";

import { useCallback, useRef, useState, type PropsWithChildren } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AssistantRuntimeProvider,
  AuiConfig,
  Suggestions,
  useAuiState,
  type SuggestionConfig,
} from "@assistant-ui/react";
import { useChatRuntime } from "@assistant-ui/ai-sdk";
import type { UIMessage } from "ai";
import {
  Banknote,
  Bot,
  Database,
  History,
  LockKeyhole,
  ShieldCheck,
  SquarePen,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Thread,
  type ThreadComponents,
  type ThreadGroupPart,
} from "@/components/assistant-ui/elements/thread.aui";
import type { AnalystThreadSummary } from "@/modules/analyst/analyst.types";
import { AnalystHistoryPanel } from "./AnalystHistoryPanel";
import { AnalystToolFallback } from "./AnalystToolFallback";
import {
  ANALYST_THREADS_QUERY_KEY,
  createAnalystThread,
  deleteAnalystThread,
  fetchAnalystThread,
  fetchAnalystThreads,
  saveAnalystThread,
} from "./analyst-history-api";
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

function AnalystHeader({
  onReset,
  onOpenHistory,
}: {
  onReset: () => void;
  onOpenHistory: () => void;
}) {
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
      <div className="flex shrink-0 items-center gap-1.5">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-8 md:hidden"
          onClick={onOpenHistory}
          aria-label="Riwayat percakapan"
          title="Riwayat percakapan"
        >
          <History className="size-4" />
        </Button>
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
      </div>
    </header>
  );
}

function AnalystSession({
  suggestions,
  initialMessages,
  threadId,
  onThreadSaved,
  onReset,
  onOpenHistory,
}: {
  suggestions: SuggestionConfig[];
  initialMessages: UIMessage[];
  threadId: string | null;
  onThreadSaved: (thread: AnalystThreadSummary) => void;
  onReset: () => void;
  onOpenHistory: () => void;
}) {
  const [transport] = useState(createAnalystTransport);
  const persistedThreadIdRef = useRef(threadId);
  const saveQueueRef = useRef(Promise.resolve());

  const runtime = useChatRuntime({
    transport,
    messages: initialMessages,
    onFinish: ({ messages, isError, isAbort }) => {
      if (isError || isAbort) return;

      saveQueueRef.current = saveQueueRef.current.then(async () => {
        try {
          const currentId = persistedThreadIdRef.current;
          const saved = currentId
            ? await saveAnalystThread(currentId, messages)
            : await createAnalystThread(messages);
          persistedThreadIdRef.current = saved.id;
          onThreadSaved(saved);
        } catch {
          toast.error("Gagal menyimpan percakapan.");
        }
      });
    },
  });
  const config = AuiConfig({ suggestions: Suggestions(suggestions) });

  return (
    <AssistantRuntimeProvider runtime={runtime} config={config}>
      <div className="flex h-full min-h-0 flex-col">
        <AnalystHeader onReset={onReset} onOpenHistory={onOpenHistory} />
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
  const queryClient = useQueryClient();
  const { data: threadsData } = useQuery({
    queryKey: ANALYST_THREADS_QUERY_KEY,
    queryFn: fetchAnalystThreads,
    staleTime: 30_000,
    retry: false,
  });
  const threads = threadsData ?? [];
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [initialMessages, setInitialMessages] = useState<UIMessage[]>([]);
  const [sessionKey, setSessionKey] = useState(0);
  const [loadingThreadId, setLoadingThreadId] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);

  const handleNewChat = useCallback(() => {
    setActiveThreadId(null);
    setInitialMessages([]);
    setSessionKey((key) => key + 1);
    setHistoryOpen(false);
  }, []);

  const handleSelectThread = useCallback(
    async (id: string) => {
      setHistoryOpen(false);
      if (id === activeThreadId) return;

      setLoadingThreadId(id);
      try {
        const detail = await fetchAnalystThread(id);
        setActiveThreadId(detail.id);
        setInitialMessages(detail.messages);
        setSessionKey((key) => key + 1);
      } catch {
        toast.error("Gagal memuat percakapan.");
      } finally {
        setLoadingThreadId(null);
      }
    },
    [activeThreadId],
  );

  const handleThreadSaved = useCallback(
    (saved: AnalystThreadSummary) => {
      queryClient.setQueryData<AnalystThreadSummary[]>(
        ANALYST_THREADS_QUERY_KEY,
        (current) => [
          saved,
          ...(current ?? []).filter((thread) => thread.id !== saved.id),
        ],
      );
      setActiveThreadId(saved.id);
    },
    [queryClient],
  );

  const handleDeleteThread = useCallback(
    async (id: string) => {
      try {
        await deleteAnalystThread(id);
        queryClient.setQueryData<AnalystThreadSummary[]>(
          ANALYST_THREADS_QUERY_KEY,
          (current) => (current ?? []).filter((thread) => thread.id !== id),
        );
        if (id === activeThreadId) {
          setActiveThreadId(null);
          setInitialMessages([]);
          setSessionKey((key) => key + 1);
        }
        toast.success("Percakapan dihapus");
      } catch {
        toast.error("Gagal menghapus percakapan.");
      }
    },
    [activeThreadId, queryClient],
  );

  const historyPanelProps = {
    threads,
    activeThreadId,
    loadingThreadId,
    onSelect: (id: string) => void handleSelectThread(id),
    onDelete: (id: string) => void handleDeleteThread(id),
  };

  return (
    <div className="flex h-full min-h-0">
      <aside className="hidden w-60 shrink-0 border-r border-border/70 md:flex">
        <AnalystHistoryPanel {...historyPanelProps} className="w-full" />
      </aside>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <AnalystSession
          key={sessionKey}
          suggestions={suggestions}
          initialMessages={initialMessages}
          threadId={activeThreadId}
          onThreadSaved={handleThreadSaved}
          onReset={handleNewChat}
          onOpenHistory={() => setHistoryOpen(true)}
        />
      </div>

      <Sheet open={historyOpen} onOpenChange={setHistoryOpen}>
        <SheetContent side="left" className="w-72 p-0">
          <SheetHeader className="sr-only">
            <SheetTitle>Riwayat percakapan</SheetTitle>
          </SheetHeader>
          <AnalystHistoryPanel {...historyPanelProps} className="pt-2" />
        </SheetContent>
      </Sheet>
    </div>
  );
}
