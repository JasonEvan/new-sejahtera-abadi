import dayjs, { type Dayjs } from "dayjs";
import utc from "dayjs/plugin/utc";
import timezonePlugin from "dayjs/plugin/timezone";
import { z } from "zod";
import { AppError } from "@/lib/errors";
import { DEFAULT_ANALYST_TIMEZONE } from "./analyst.context";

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

export const dateRangeInputSchema = z.object({
  from: isoDateSchema
    .optional()
    .describe(
      "Tanggal mulai (YYYY-MM-DD) pada timezone perusahaan. Default: awal bulan berjalan.",
    ),
  to: isoDateSchema
    .optional()
    .describe(
      "Tanggal akhir inklusif (YYYY-MM-DD) pada timezone perusahaan. Default: hari ini.",
    ),
});

export const salesReportInputSchema = dateRangeInputSchema.extend({
  groupBy: z
    .enum(["client", "stock", "salesperson"])
    .describe("Kelompokkan laporan penjualan berdasarkan client, stock, atau salesperson."),
  limit: z
    .number()
    .int()
    .min(1)
    .max(50)
    .default(DEFAULT_TOOL_LIMIT)
    .describe("Jumlah baris teratas yang dikembalikan (1-50, default 20)."),
});

export const profitReportInputSchema = z.object({
  month: z.number().int().min(1).max(12).describe("Bulan laporan (1-12)."),
  year: z.number().int().min(2000).max(2100).describe("Tahun laporan."),
  limit: z
    .number()
    .int()
    .min(1)
    .max(50)
    .default(DEFAULT_TOOL_LIMIT)
    .describe("Jumlah nota teratas berdasarkan profit (1-50, default 20)."),
});

export const outstandingInputSchema = z.object({
  clientName: z
    .string()
    .trim()
    .min(1)
    .optional()
    .describe("Nama client (boleh sebagian). Kosongkan untuk ringkasan per client."),
  clientCity: z
    .string()
    .trim()
    .min(1)
    .optional()
    .describe("Kota client untuk mempersempit pencarian nama yang sama."),
  includePaid: z
    .boolean()
    .optional()
    .describe("Sertakan nota/client yang sudah lunas (default false)."),
  limit: z
    .number()
    .int()
    .min(1)
    .max(50)
    .default(DEFAULT_TOOL_LIMIT)
    .describe("Jumlah baris teratas (1-50, default 20)."),
});

export const stockLevelsInputSchema = z.object({
  search: z
    .string()
    .trim()
    .min(1)
    .optional()
    .describe("Cari nama barang (boleh sebagian)."),
  lowStockOnly: z
    .boolean()
    .optional()
    .describe("Hanya tampilkan stok dengan ending_stock <= 5."),
  limit: z
    .number()
    .int()
    .min(1)
    .max(100)
    .default(50)
    .describe("Jumlah barang maksimum (1-100, default 50)."),
});

export const inventoryLedgerInputSchema = z.object({
  stockName: z
    .string()
    .trim()
    .min(1)
    .describe("Nama barang (boleh sebagian; wajib jika ada lebih dari satu kecocokan)."),
  limit: z
    .number()
    .int()
    .min(1)
    .max(100)
    .default(50)
    .describe("Jumlah transaksi terbaru yang ditampilkan (1-100, default 50)."),
});

export const assetValueInputSchema = z.object({
  limit: z
    .number()
    .int()
    .min(1)
    .max(50)
    .default(DEFAULT_TOOL_LIMIT)
    .describe("Jumlah barang teratas berdasarkan nilai aset (1-50, default 20)."),
});

export const purchaseReportInputSchema = dateRangeInputSchema.extend({
  groupBy: z
    .enum(["summary", "client", "stock"])
    .default("summary")
    .describe(
      "summary untuk total pembelian, client untuk daftar supplier teratas, stock untuk barang paling banyak dibeli.",
    ),
  limit: z
    .number()
    .int()
    .min(1)
    .max(50)
    .default(DEFAULT_TOOL_LIMIT)
    .describe("Jumlah baris teratas (1-50, default 20)."),
});

export const returnsReportInputSchema = dateRangeInputSchema.extend({
  groupBy: z
    .enum(["client", "stock"])
    .default("client")
    .describe("Kelompokkan retur berdasarkan client atau stock."),
  limit: z
    .number()
    .int()
    .min(1)
    .max(50)
    .default(DEFAULT_TOOL_LIMIT)
    .describe("Jumlah baris teratas (1-50, default 20)."),
});

export const clientSummaryInputSchema = z.object({
  clientName: z
    .string()
    .trim()
    .min(1)
    .describe("Nama client (boleh sebagian; wajib jika ada lebih dari satu kecocokan)."),
  clientCity: z
    .string()
    .trim()
    .min(1)
    .optional()
    .describe("Kota client untuk mempersempit pencarian nama yang sama."),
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
