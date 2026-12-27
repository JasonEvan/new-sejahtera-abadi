import type { SuggestionConfig } from "@assistant-ui/react";
import { hasPermission } from "@/modules/analyst/analyst.permissions";

type AnalystSuggestion = {
  title: string;
  label: string;
  prompt: string;
  permission: string;
};

const MAX_SUGGESTIONS = 4;

const ANALYST_SUGGESTIONS: AnalystSuggestion[] = [
  {
    title: "Ringkasan bulan ini",
    label: "omzet, laba, piutang",
    prompt:
      "Berikan ringkasan bisnis bulan ini: omzet, laba kotor, pembayaran masuk, dan sisa piutang.",
    permission: "sales.view",
  },
  {
    title: "Piutang terbesar",
    label: "belum lunas",
    prompt: "Siapa 5 client dengan piutang belum lunas terbesar?",
    permission: "sales.payment.view",
  },
  {
    title: "Stok menipis",
    label: "perlu restock",
    prompt: "Barang apa saja yang stoknya menipis (5 atau kurang)?",
    permission: "stock.view",
  },
  {
    title: "Performa sales",
    label: "bulan ini",
    prompt: "Tampilkan performa penjualan per salesperson bulan ini.",
    permission: "sales.view",
  },
  {
    title: "Laporan laba",
    label: "bulan ini",
    prompt: "Tampilkan laporan laba bulan ini beserta rincian per salesperson.",
    permission: "profit-loss.view",
  },
  {
    title: "Utang terbesar",
    label: "belum lunas",
    prompt: "Siapa client dengan utang belum lunas terbesar?",
    permission: "purchase.payment.view",
  },
];

export function buildAnalystSuggestions(
  permissions: string[] | null | undefined,
): SuggestionConfig[] {
  return ANALYST_SUGGESTIONS.filter((suggestion) =>
    hasPermission(permissions, suggestion.permission),
  )
    .slice(0, MAX_SUGGESTIONS)
    .map(({ title, label, prompt }) => ({ title, label, prompt }));
}
