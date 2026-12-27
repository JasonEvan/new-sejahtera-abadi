"use client";

import { MessageSquare, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { AnalystThreadSummary } from "@/modules/analyst/analyst.types";

function formatThreadTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function AnalystHistoryPanel({
  threads,
  activeThreadId,
  loadingThreadId,
  onSelect,
  onDelete,
  className,
}: {
  threads: AnalystThreadSummary[];
  activeThreadId: string | null;
  loadingThreadId: string | null;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  className?: string;
}) {
  return (
    <div className={cn("flex h-full min-h-0 flex-col", className)}>
      <div className="text-muted-foreground flex items-center justify-between px-4 py-3 text-xs font-medium tracking-wide uppercase">
        <span>Riwayat</span>
        <span className="tabular-nums">{threads.length}</span>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        {threads.length === 0 ? (
          <p className="text-muted-foreground px-2 py-2 text-xs leading-relaxed">
            Belum ada percakapan tersimpan.
          </p>
        ) : (
          <ul className="flex flex-col gap-0.5">
            {threads.map((thread) => {
              const active = thread.id === activeThreadId;
              const loading = thread.id === loadingThreadId;

              return (
                <li
                  key={thread.id}
                  className="group relative flex items-center"
                >
                  <button
                    type="button"
                    onClick={() => onSelect(thread.id)}
                    disabled={loading}
                    aria-current={active ? "true" : undefined}
                    className={cn(
                      "focus-visible:ring-ring/50 flex min-w-0 flex-1 flex-col gap-0.5 rounded-lg px-2.5 py-2 text-start transition-colors outline-none focus-visible:ring-1",
                      active
                        ? "bg-accent text-accent-foreground"
                        : "hover:bg-accent/50",
                      loading && "opacity-60",
                    )}
                  >
                    <span className="flex w-full items-center gap-2">
                      <MessageSquare className="size-3.5 shrink-0 opacity-70" />
                      <span className="truncate text-xs font-medium">
                        {thread.title}
                      </span>
                    </span>
                    <span className="text-muted-foreground ps-5 text-[11px]">
                      {loading
                        ? "Memuat…"
                        : formatThreadTime(thread.updatedAt)}
                    </span>
                  </button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="text-muted-foreground hover:text-destructive me-1 size-7 shrink-0 opacity-100 focus-visible:opacity-100 md:opacity-0 md:group-hover:opacity-100"
                    aria-label={`Hapus percakapan ${thread.title}`}
                    title="Hapus percakapan"
                    onClick={(event) => {
                      event.stopPropagation();
                      onDelete(thread.id);
                    }}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
