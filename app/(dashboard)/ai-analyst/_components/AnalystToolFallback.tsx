"use client";

import { useState } from "react";
import type { ToolCallMessagePartComponent } from "@assistant-ui/react";
import {
  CheckIcon,
  ChevronDownIcon,
  CircleAlertIcon,
  Loader2Icon,
  XCircleIcon,
} from "lucide-react";
import { CollapsibleTrigger } from "@/components/assistant-ui/elements/collapsible-root";
import {
  ToolFallbackArgs,
  ToolFallbackContent,
  ToolFallbackError,
  ToolFallbackResult,
  ToolFallbackRoot,
} from "@/components/assistant-ui/elements/tool-fallback.aui";
import { cn } from "@/lib/utils";

type ToolLabel = {
  running: string;
  done: string;
};

const TOOL_LABELS: Record<string, ToolLabel> = {
  get_business_overview: {
    running: "Mengambil ringkasan bisnis",
    done: "Ringkasan bisnis",
  },
  get_sales_report: {
    running: "Menganalisis laporan penjualan",
    done: "Laporan penjualan",
  },
  get_profit_report: {
    running: "Mengambil laporan laba",
    done: "Laporan laba",
  },
  get_receivables: {
    running: "Mengecek piutang",
    done: "Data piutang",
  },
  get_payables: {
    running: "Mengecek utang",
    done: "Data utang",
  },
  get_stock_levels: {
    running: "Mengecek level stok",
    done: "Level stok",
  },
  get_inventory_ledger: {
    running: "Mengambil kartu persediaan",
    done: "Kartu persediaan",
  },
  get_asset_value: {
    running: "Menghitung nilai aset",
    done: "Nilai aset",
  },
  get_purchase_report: {
    running: "Mengambil laporan pembelian",
    done: "Laporan pembelian",
  },
  get_sales_returns_report: {
    running: "Mengecek retur penjualan",
    done: "Retur penjualan",
  },
  get_purchase_returns_report: {
    running: "Mengecek retur pembelian",
    done: "Retur pembelian",
  },
  get_client_summary: {
    running: "Melihat ringkasan client",
    done: "Ringkasan client",
  },
};

export const AnalystToolFallback: ToolCallMessagePartComponent = ({
  toolName,
  argsText,
  result,
  isError,
  status,
}) => {
  const [open, setOpen] = useState(false);
  const statusType = status?.type ?? "complete";
  const isRunning = statusType === "running";
  const requiresAction = statusType === "requires-action";
  const isFailed = statusType === "incomplete" || Boolean(isError);
  const readableName = toolName.replaceAll("_", " ");
  const label = TOOL_LABELS[toolName] ?? {
    running: `Menjalankan ${readableName}`,
    done: readableName,
  };

  const statusLabel = isRunning
    ? label.running
    : requiresAction
      ? "Menunggu konfirmasi"
      : isFailed
        ? "Gagal mengambil data"
        : label.done;
  const Icon = isRunning
    ? Loader2Icon
    : isFailed
      ? XCircleIcon
      : requiresAction
        ? CircleAlertIcon
        : CheckIcon;

  return (
    <ToolFallbackRoot open={open} onOpenChange={setOpen} className="mb-1">
      <CollapsibleTrigger
        data-slot="analyst-tool-trigger"
        className={cn(
          "aui-tool-fallback-trigger group/trigger text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 flex w-fit max-w-full items-center gap-2 rounded-md py-1.5 text-xs transition-colors outline-none focus-visible:ring-1 active:scale-[0.98]",
          isRunning && "shimmer motion-reduce:animate-none",
        )}
      >
        <Icon
          className={cn(
            "size-3.5 shrink-0",
            isRunning && "animate-spin motion-reduce:animate-none",
            isFailed && "text-destructive",
            requiresAction && "text-amber-600 dark:text-amber-400",
          )}
        />
        <span className="min-w-0 wrap-anywhere">{statusLabel}</span>
        <ChevronDownIcon
          className={cn(
            "size-3.5 shrink-0 -rotate-90 transition-transform duration-200 group-data-open/trigger:rotate-0",
          )}
        />
      </CollapsibleTrigger>
      <ToolFallbackContent>
        <ToolFallbackError status={status} />
        <ToolFallbackArgs argsText={argsText} />
        <ToolFallbackResult result={result} />
      </ToolFallbackContent>
    </ToolFallbackRoot>
  );
};
