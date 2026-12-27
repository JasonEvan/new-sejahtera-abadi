import dayjs, { type Dayjs } from "dayjs";
import utc from "dayjs/plugin/utc";
import timezonePlugin from "dayjs/plugin/timezone";
import { z } from "zod";
import { AppError } from "@/lib/errors";
import { DEFAULT_ANALYST_TIMEZONE } from "./analyst.context";
import {
  REPORT_DATASETS,
  REPORT_GROUP_BY,
  REPORT_SORT_SELECTIONS,
} from "./analyst.semantic";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

export const MAX_DATE_RANGE_DAYS = 366;
export const DEFAULT_TOOL_LIMIT = 20;
export const LOW_STOCK_THRESHOLD = 5;

export function isValidIsoDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD")
  .refine(isValidIsoDate, "Tanggal tidak valid");

export const reportInputSchema = z.object({
  from: isoDateSchema.describe(
    "Tanggal mulai (YYYY-MM-DD) pada timezone perusahaan. Wajib diisi; hitung tanggal relatif dari current date pada instruksi.",
  ),
  to: isoDateSchema.describe(
    "Tanggal akhir inklusif (YYYY-MM-DD) pada timezone perusahaan. Wajib diisi.",
  ),
  dataset: z
    .enum(REPORT_DATASETS)
    .describe(
      "sales untuk penjualan, purchase untuk pembelian, sales_purchase untuk gabungan nota jual+beli per barang.",
    ),
  groupBy: z
    .enum(REPORT_GROUP_BY)
    .describe(
      "summary untuk total periode, client, stock, atau salesperson. Ketersediaan: sales -> summary/client/stock/salesperson; purchase -> summary/client/stock; sales_purchase -> stock.",
    ),
  sortBy: z
    .enum(REPORT_SORT_SELECTIONS)
    .describe(
      "Wajib diisi. Gunakan 'default' untuk urutan default dataset/groupBy (atau untuk groupBy summary), atau pilih metrik pengurut menurun yang didukung: invoiceCount, invoicedAmount, outstandingBalance, qtySold, revenue, grossProfit, qtyPurchased, amount, transactionCount, salesInvoiceCount, purchaseInvoiceCount, salesAmount, purchaseAmount.",
    ),
  limit: z
    .number()
    .int()
    .min(1)
    .max(50)
    .describe(
      "Wajib diisi 1-50; gunakan 20 bila tidak ada preferensi (diabaikan untuk summary).",
    ),
});

export const profitReportInputSchema = z.object({
  month: z.number().int().min(1).max(12).describe("Bulan laporan (1-12)."),
  year: z.number().int().min(2000).max(2100).describe("Tahun laporan."),
  limit: z
    .number()
    .int()
    .min(1)
    .max(50)
    .describe(
      "Wajib diisi. Jumlah nota teratas berdasarkan profit (1-50); gunakan 20 bila tidak ada preferensi.",
    ),
});

export const outstandingInputSchema = z.object({
  clientName: z
    .string()
    .trim()
    .min(1)
    .nullable()
    .describe(
      "Nama client (boleh sebagian), atau null untuk ringkasan per client semua client.",
    ),
  clientCity: z
    .string()
    .trim()
    .min(1)
    .nullable()
    .describe(
      "Kota client untuk mempersempit pencarian nama yang sama, atau null bila tidak diperlukan.",
    ),
  includePaid: z
    .boolean()
    .describe(
      "Wajib true/false: true untuk menyertakan nota/client yang sudah lunas, false untuk hanya yang belum lunas.",
    ),
  limit: z
    .number()
    .int()
    .min(1)
    .max(50)
    .describe(
      "Wajib diisi. Jumlah baris teratas (1-50); gunakan 20 bila tidak ada preferensi.",
    ),
});

export const stockLevelsInputSchema = z.object({
  search: z
    .string()
    .trim()
    .min(1)
    .nullable()
    .describe("Cari nama barang (boleh sebagian), atau null untuk semua barang."),
  lowStockOnly: z
    .boolean()
    .describe(
      "Wajib true/false: true hanya stok dengan ending_stock <= 5, false untuk semua stok.",
    ),
  limit: z
    .number()
    .int()
    .min(1)
    .max(100)
    .describe(
      "Wajib diisi. Jumlah barang maksimum (1-100); gunakan 50 bila tidak ada preferensi.",
    ),
});

export const inventoryLedgerInputSchema = z.object({
  stockName: z
    .string()
    .trim()
    .min(1)
    .describe(
      "Nama barang (boleh sebagian; wajib jika ada lebih dari satu kecocokan).",
    ),
  limit: z
    .number()
    .int()
    .min(1)
    .max(100)
    .describe(
      "Wajib diisi. Jumlah transaksi terbaru (1-100); gunakan 50 bila tidak ada preferensi.",
    ),
});

export const assetValueInputSchema = z.object({
  limit: z
    .number()
    .int()
    .min(1)
    .max(50)
    .describe(
      "Wajib diisi. Jumlah barang teratas berdasarkan nilai aset (1-50); gunakan 20 bila tidak ada preferensi.",
    ),
});

export const returnsReportInputSchema = z.object({
  from: isoDateSchema.describe(
    "Tanggal mulai retur (YYYY-MM-DD) pada timezone perusahaan. Wajib diisi; hitung tanggal relatif dari current date pada instruksi.",
  ),
  to: isoDateSchema.describe(
    "Tanggal akhir inklusif retur (YYYY-MM-DD) pada timezone perusahaan. Wajib diisi.",
  ),
  groupBy: z
    .enum(["client", "stock"])
    .describe("Wajib diisi: kelompokkan retur berdasarkan client atau stock."),
  limit: z
    .number()
    .int()
    .min(1)
    .max(50)
    .describe(
      "Wajib diisi. Jumlah baris teratas (1-50); gunakan 20 bila tidak ada preferensi.",
    ),
});

export const clientSummaryInputSchema = z.object({
  clientName: z
    .string()
    .trim()
    .min(1)
    .describe(
      "Nama client (boleh sebagian; wajib jika ada lebih dari satu kecocokan).",
    ),
  clientCity: z
    .string()
    .trim()
    .min(1)
    .nullable()
    .describe(
      "Kota client untuk mempersempit pencarian nama yang sama, atau null bila tidak diperlukan.",
    ),
});

export type ResolvedDateRange = {
  from: string;
  to: string;
  timezone: string;
  days: number;
  fromDate: Date;
  toDate: Date;
};

export function resolveDateRange(
  input: { from?: string; to?: string },
  timezone: string = DEFAULT_ANALYST_TIMEZONE,
  now: Dayjs = dayjs(),
): ResolvedDateRange {
  const zone = timezone.trim() || DEFAULT_ANALYST_TIMEZONE;
  const nowInZone = now.tz(zone);

  const from = input.from ?? nowInZone.startOf("month").format("YYYY-MM-DD");
  const to = input.to ?? nowInZone.format("YYYY-MM-DD");

  if (!isValidIsoDate(from) || !isValidIsoDate(to)) {
    throw new AppError("Tanggal harus berformat YYYY-MM-DD dan valid.", 400);
  }

  if (from > to) {
    throw new AppError("Tanggal mulai harus sebelum atau sama dengan tanggal akhir.", 400);
  }

  const [fromYear, fromMonth, fromDay] = from.split("-").map(Number);
  const [toYear, toMonth, toDay] = to.split("-").map(Number);
  const days =
    Math.floor(
      (Date.UTC(toYear, toMonth - 1, toDay) -
        Date.UTC(fromYear, fromMonth - 1, fromDay)) /
        86_400_000,
    ) + 1;

  if (days > MAX_DATE_RANGE_DAYS) {
    throw new AppError(
      `Rentang tanggal maksimal ${MAX_DATE_RANGE_DAYS} hari.`,
      400,
    );
  }

  return {
    from,
    to,
    timezone: zone,
    days,
    fromDate: dayjs.tz(from, zone).startOf("day").toDate(),
    toDate: dayjs.tz(to, zone).endOf("day").toDate(),
  };
}

export function normalizeDisplayDate(value: string | null): string | null {
  if (!value) return value;
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if (!match) return value;
  return `${match[3]}-${match[2]}-${match[1]}`;
}

export function clampLimit(
  value: number | undefined,
  defaultValue: number = DEFAULT_TOOL_LIMIT,
  max: number = 50,
): number {
  if (value === undefined || Number.isNaN(value)) return defaultValue;
  return Math.min(Math.max(Math.trunc(value), 1), max);
}
