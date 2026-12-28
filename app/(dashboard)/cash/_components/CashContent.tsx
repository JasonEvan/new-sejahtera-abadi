"use client";

import { useEffect, useState } from "react";
import { DataTable } from "@/components/shared/DataTable";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { dialogs } from "@/lib/dialogs";
import { cn } from "@/lib/utils";
import { addCashEntryKey } from "@/modules/cash/cash.keys";
import { useGetCashEntries } from "@/modules/cash/cash.queries";
import { useMe } from "@/modules/user/user.queries";
import {
  ArrowDownCircle,
  ArrowUpCircle,
  ReceiptText,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import CashForm from "./CashForm";
import { useColumns } from "./columns";

type CashFilter = "all" | "in" | "out";

const FILTER_OPTIONS: { value: CashFilter; label: string }[] = [
  { value: "all", label: "Semua" },
  { value: "in", label: "Masuk" },
  { value: "out", label: "Keluar" },
];

const formatCurrency = (value: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);

export default function CashContent() {
  const { data: ledger, isLoading, isError, error } = useGetCashEntries();
  const [filter, setFilter] = useState<CashFilter>("all");
  const entries = ledger?.data ?? [];
  const currentBalance = ledger?.current_balance;
  const columns = useColumns();
  const { data: user } = useMe();
  const canCreate = user?.permissions?.includes("cash.create");

  useEffect(() => {
    if (isError) {
      toast.error(error.message || "Gagal memuat data kas", {
        position: "bottom-right",
      });
    }
  }, [error, isError]);

  function handleOpenForm(type: "in" | "out") {
    dialogs.open({
      title: type === "in" ? "Kas Masuk" : "Kas Keluar",
      description:
        type === "in"
          ? "Catat uang masuk ke kas"
          : "Catat uang keluar dari kas",
      type: "form",
      formId: "cash-entry-form",
      mutationKey: addCashEntryKey(),
      children: <CashForm defaultType={type} />,
    });
  }

  const counts: Record<CashFilter, number> = {
    all: entries.length,
    in: entries.filter((entry) => entry.type === "in").length,
    out: entries.filter((entry) => entry.type === "out").length,
  };

  const filteredEntries =
    filter === "all"
      ? entries
      : entries.filter((entry) => entry.type === filter);

  return (
    <div className="flex flex-col gap-3">
      <Card className="relative gap-2 overflow-hidden border-none bg-linear-to-br from-orange-600 via-amber-600 to-amber-700 py-4 text-white shadow-xl">
        <div className="absolute -right-10 -top-10 size-40 rounded-full bg-white/10 blur-3xl" />
        <div className="absolute -bottom-10 -left-10 size-40 rounded-full bg-orange-400/20 blur-3xl" />
        <CardContent className="relative flex flex-col gap-3 px-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider opacity-80">
              <Wallet className="size-4" /> Saldo Saat Ini
            </p>
            <div className="mt-1 text-2xl font-black tracking-tighter sm:text-3xl">
              {currentBalance === undefined
                ? "…"
                : formatCurrency(currentBalance)}
            </div>
          </div>
          {canCreate && (
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                onClick={() => handleOpenForm("in")}
                className="border border-white/30 bg-white/15 text-white shadow-none hover:bg-white/25"
              >
                <ArrowDownCircle /> Kas Masuk
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => handleOpenForm("out")}
                className="border border-white/30 bg-black/15 text-white shadow-none hover:bg-black/25"
              >
                <ArrowUpCircle /> Kas Keluar
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="gap-0 overflow-hidden py-0">
        <CardHeader className="flex flex-col gap-2 border-b px-4 py-3 [.border-b]:pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-sm">
              <ReceiptText className="size-4 text-primary" />
              Riwayat Transaksi
            </CardTitle>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Semua uang masuk dan keluar yang tercatat
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-muted p-1">
            {FILTER_OPTIONS.map((option) => {
              const active = filter === option.value;
              return (
                <Button
                  key={option.value}
                  type="button"
                  size="sm"
                  variant={active ? "default" : "ghost"}
                  onClick={() => setFilter(option.value)}
                  className={cn(
                    "h-7 gap-1 px-2.5 text-xs",
                    !active && "text-muted-foreground",
                  )}
                >
                  {option.label}
                  <span
                    className={cn(
                      "rounded px-1 text-[10px]",
                      active
                        ? "bg-primary-foreground/20"
                        : "bg-muted-foreground/10",
                    )}
                  >
                    {counts[option.value]}
                  </span>
                </Button>
              );
            })}
          </div>
        </CardHeader>
        <CardContent className="p-3">
          {isLoading && !isError ? (
            <div className="flex justify-center py-8">
              <Spinner />
            </div>
          ) : isError ? (
            <div className="flex justify-center rounded-xl border border-destructive/20 bg-destructive/5 py-8 text-sm text-destructive">
              Gagal memuat data kas.
            </div>
          ) : filteredEntries.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed py-8 text-center">
              <div className="rounded-full bg-muted p-3">
                <ReceiptText className="size-5 text-muted-foreground" />
              </div>
              <p className="font-medium">
                {entries.length === 0
                  ? "Belum ada transaksi"
                  : "Tidak ada transaksi yang cocok"}
              </p>
              <p className="text-sm text-muted-foreground">
                {entries.length === 0
                  ? "Catat uang masuk atau keluar pertama untuk mulai."
                  : "Coba pilih filter lain."}
              </p>
            </div>
          ) : (
            <DataTable
              columns={columns}
              data={filteredEntries}
              maxHeight="520px"
              withFiltering
              searchKey="description"
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
