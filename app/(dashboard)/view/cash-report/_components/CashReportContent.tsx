"use client";

import { DataTable } from "@/components/shared/DataTable";
import DatePicker from "@/components/shared/DatePicker";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { useGetCashReport } from "@/modules/cash/cash.queries";
import dayjs from "dayjs";
import {
  ArrowDownCircle,
  ArrowUpCircle,
  CalendarDays,
  Download,
  Info,
  ReceiptText,
  Search,
  Wallet,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { columns } from "./columns";

const today = () => dayjs().format("YYYY-MM-DD");

const formatCurrency = (value: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);

const formatDateLabel = (value: string) =>
  new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(dayjs(value).toDate());

export default function CashReportContent() {
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [params, setParams] = useState({ start: today(), end: today() });
  const [isExporting, setIsExporting] = useState(false);

  const { data: report, isLoading, isError, error } = useGetCashReport(
    params.start,
    params.end,
    true,
  );

  useEffect(() => {
    if (isError) {
      toast.error(error.message || "Gagal memuat laporan kas", {
        position: "bottom-right",
      });
    }
  }, [error, isError]);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!startDate || !endDate) {
      toast.error("Pilih tanggal awal dan akhir terlebih dahulu", {
        position: "bottom-right",
      });
      return;
    }
    if (dayjs(endDate).isBefore(dayjs(startDate), "day")) {
      toast.error("Tanggal akhir tidak boleh sebelum tanggal awal", {
        position: "bottom-right",
      });
      return;
    }
    setParams({ start: startDate, end: endDate });
  }

  function applyPreset(start: string, end: string) {
    setStartDate(start);
    setEndDate(end);
    setParams({ start, end });
  }

  async function handleDownloadExcel() {
    setIsExporting(true);

    try {
      const query = new URLSearchParams({
        start_date: params.start,
        end_date: params.end,
      });
      const response = await fetch(
        `/api/export/cash-report?${query.toString()}`,
      );

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(payload?.error || "Gagal mengunduh laporan kas");
      }

      const blob = await response.blob();
      const disposition = response.headers.get("content-disposition") || "";
      const matchedFileName = disposition.match(/filename="?([^";]+)"?/i)?.[1];
      const filename =
        matchedFileName ||
        `Laporan-Kas-${params.start}_sd_${params.end}.xlsx`;

      const downloadUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = downloadUrl;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(downloadUrl);

      toast.success("Laporan kas berhasil diunduh", {
        position: "bottom-right",
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Gagal mengunduh laporan kas";
      toast.error(message, { position: "bottom-right" });
    } finally {
      setIsExporting(false);
    }
  }

  const presets = [
    { label: "Hari Ini", start: today(), end: today() },
    {
      label: "7 Hari Terakhir",
      start: dayjs().subtract(6, "day").format("YYYY-MM-DD"),
      end: today(),
    },
    {
      label: "Bulan Ini",
      start: dayjs().startOf("month").format("YYYY-MM-DD"),
      end: today(),
    },
  ];

  const periodLabel =
    params.start === params.end
      ? formatDateLabel(params.start)
      : `${formatDateLabel(params.start)} – ${formatDateLabel(params.end)}`;

  const rows = report?.rows ?? [];

  const summaryCards = [
    {
      label: "Saldo Awal",
      description: "Saldo sebelum tanggal mulai",
      value: report?.saldo_awal,
      icon: Wallet,
      iconClass: "bg-muted text-muted-foreground",
      valueClass: "text-foreground",
    },
    {
      label: "Total Masuk",
      description: "Uang masuk pada periode ini",
      value: report?.total_in,
      icon: ArrowDownCircle,
      iconClass: "bg-emerald-500/10 text-emerald-600",
      valueClass: "text-emerald-600",
    },
    {
      label: "Total Keluar",
      description: "Uang keluar pada periode ini",
      value: report?.total_out,
      icon: ArrowUpCircle,
      iconClass: "bg-destructive/10 text-destructive",
      valueClass: "text-destructive",
    },
  ];

  return (
    <div className="flex flex-col gap-3">
      <Card className="gap-0 border-border/60 bg-muted/30 py-0 shadow-sm">
        <CardContent className="flex flex-col gap-3 p-3 sm:p-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2">
              <div className="mt-0.5 rounded-lg bg-primary/10 p-1.5">
                <CalendarDays className="size-4 text-primary" />
              </div>
              <div>
                <p className="text-sm font-semibold">Periode Laporan</p>
                <p className="text-xs text-muted-foreground">
                  Pilih rentang tanggal atau gunakan pilihan cepat.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {presets.map((preset) => {
                const active =
                  params.start === preset.start && params.end === preset.end;
                return (
                  <Button
                    key={preset.label}
                    type="button"
                    size="sm"
                    variant={active ? "default" : "outline"}
                    onClick={() => applyPreset(preset.start, preset.end)}
                  >
                    {preset.label}
                  </Button>
                );
              })}
            </div>
          </div>

          <form
            onSubmit={handleSubmit}
            className="flex flex-wrap items-end gap-2 border-t border-border/60 pt-3"
          >
            <div className="flex flex-col gap-1">
              <label htmlFor="cash-start" className="text-sm font-medium">
                Tanggal Awal
              </label>
              <DatePicker
                id="cash-start"
                value={startDate}
                onChange={setStartDate}
                className="w-44"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="cash-end" className="text-sm font-medium">
                Tanggal Akhir
              </label>
              <DatePicker
                id="cash-end"
                value={endDate}
                onChange={setEndDate}
                className="w-44"
              />
            </div>
            <Button type="submit">
              <Search /> Tampilkan
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={handleDownloadExcel}
              disabled={!report || isLoading || isExporting}
            >
              <Download />
              {isExporting ? "Mengunduh..." : "Download Excel"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="grid gap-3 lg:grid-cols-5">
        <Card className="relative gap-2 overflow-hidden border-none bg-linear-to-br from-orange-600 via-amber-600 to-amber-700 py-4 text-white shadow-xl lg:col-span-2">
          <div className="absolute -right-10 -top-10 size-40 rounded-full bg-white/10 blur-3xl" />
          <div className="absolute -bottom-10 -left-10 size-40 rounded-full bg-orange-400/20 blur-3xl" />
          <CardHeader className="flex flex-row items-center justify-between px-4 pb-0">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider opacity-80">
              Saldo Akhir
            </CardTitle>
            <div className="rounded-lg bg-white/20 p-1.5 backdrop-blur-md">
              <Wallet className="size-4 text-white" />
            </div>
          </CardHeader>
          <CardContent className="px-4">
            <div className="text-2xl font-black tracking-tighter sm:text-3xl">
              {report ? formatCurrency(report.saldo_akhir) : "…"}
            </div>
            <p className="mt-1 text-xs font-medium opacity-80">
              Periode {periodLabel}
            </p>
          </CardContent>
        </Card>

        <div className="grid gap-3 sm:grid-cols-3 lg:col-span-3">
          {summaryCards.map((card) => (
            <Card key={card.label} className="gap-2 py-4">
              <CardHeader className="flex flex-row items-center justify-between gap-2 px-4 pb-0">
                <CardTitle className="text-xs font-medium text-muted-foreground">
                  {card.label}
                </CardTitle>
                <div className={`rounded-md p-1.5 ${card.iconClass}`}>
                  <card.icon className="size-4" />
                </div>
              </CardHeader>
              <CardContent className="px-4">
                <p className={`text-xl font-bold ${card.valueClass}`}>
                  {card.value === undefined
                    ? "…"
                    : formatCurrency(card.value)}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {card.description}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0" />
        Saldo awal mencakup seluruh transaksi sebelum tanggal mulai laporan.
      </p>

      <Card className="gap-0 overflow-hidden py-0">
        <CardHeader className="flex flex-col gap-1 border-b px-4 py-3 [.border-b]:pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-sm">
              <ReceiptText className="size-4 text-primary" />
              Rincian Transaksi
            </CardTitle>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Periode {periodLabel}
            </p>
          </div>
          {report && (
            <span className="w-fit rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
              {rows.length} transaksi
            </span>
          )}
        </CardHeader>
        <CardContent className="p-3">
          {isLoading ? (
            <div className="flex justify-center py-8">
              <Spinner />
            </div>
          ) : isError ? (
            <div className="flex justify-center rounded-xl border border-destructive/20 bg-destructive/5 py-8 text-sm text-destructive">
              Gagal memuat laporan kas.
            </div>
          ) : rows.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed py-8 text-center">
              <div className="rounded-full bg-muted p-3">
                <ReceiptText className="size-5 text-muted-foreground" />
              </div>
              <p className="font-medium">Belum ada transaksi</p>
              <p className="text-sm text-muted-foreground">
                Tidak ada uang masuk atau keluar pada periode ini.
              </p>
            </div>
          ) : (
            <DataTable columns={columns} data={rows} maxHeight="520px" />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
