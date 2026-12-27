import { AppError } from "@/lib/errors";
import type { DateRangeInput } from "./analyst.types";

export const REPORT_DATASETS = [
  "sales",
  "purchase",
  "sales_purchase",
] as const;

export type ReportDataset = (typeof REPORT_DATASETS)[number];

export const REPORT_GROUP_BY = [
  "summary",
  "client",
  "stock",
  "salesperson",
] as const;

export type ReportGroupBy = (typeof REPORT_GROUP_BY)[number];

export const REPORT_SORT_FIELDS = [
  "invoiceCount",
  "invoicedAmount",
  "outstandingBalance",
  "qtySold",
  "revenue",
  "grossProfit",
  "qtyPurchased",
  "amount",
  "transactionCount",
  "salesInvoiceCount",
  "purchaseInvoiceCount",
  "salesAmount",
  "purchaseAmount",
] as const;

export type ReportSortField = (typeof REPORT_SORT_FIELDS)[number];

export const REPORT_SORT_SELECTIONS = [
  "default",
  ...REPORT_SORT_FIELDS,
] as const;

export type ReportDimensionKey = "clientName" | "stockName" | "salespersonName";

export interface ReportInput extends DateRangeInput {
  dataset: ReportDataset;
  groupBy: ReportGroupBy;
  sortBy?: ReportSortField;
  limit?: number;
}

export type ReportSpec =
  | {
      kind: "summary";
      basis: string;
      defaultSortBy: null;
      sortableBy: readonly ReportSortField[];
    }
  | {
      kind: "rows";
      basis: string;
      labelKey: ReportDimensionKey;
      defaultSortBy: ReportSortField;
      sortableBy: readonly ReportSortField[];
    };

export const REPORT_DATASET_PERMISSIONS: Record<
  ReportDataset,
  readonly string[]
> = {
  sales: ["sales.view"],
  purchase: ["purchase.view"],
  sales_purchase: ["sales.view", "purchase.view"],
};

export const REPORT_SPECS: Record<
  ReportDataset,
  Partial<Record<ReportGroupBy, ReportSpec>>
> = {
  sales: {
    summary: {
      kind: "summary",
      basis:
        "invoicedAmount memakai invoice_value (setelah diskon faktur); grossProfit mengikuti definisi dashboard: (harga jual - harga pokok) x qty, belum memperhitungkan retur; outstandingBalance adalah sisa tagihan nota yang tanggalnya berada pada periode ini; salesReturnCount adalah jumlah nota retur penjualan pada periode ini.",
      defaultSortBy: null,
      sortableBy: [],
    },
    client: {
      kind: "rows",
      basis:
        "invoicedAmount memakai invoice_value (setelah diskon faktur); invoiceCount adalah jumlah nota penjualan; outstandingBalance adalah sisa tagihan nota pada periode ini.",
      labelKey: "clientName",
      defaultSortBy: "invoicedAmount",
      sortableBy: ["invoiceCount", "invoicedAmount", "outstandingBalance"],
    },
    stock: {
      kind: "rows",
      basis:
        "revenue memakai total_price baris (sebelum diskon faktur); qtySold dalam satuan barang; grossProfit = (harga jual - harga pokok) x qty belum memperhitungkan retur; invoiceCount adalah jumlah nota penjualan berbeda yang memuat barang.",
      labelKey: "stockName",
      defaultSortBy: "revenue",
      sortableBy: ["invoiceCount", "qtySold", "revenue", "grossProfit"],
    },
    salesperson: {
      kind: "rows",
      basis:
        "revenue memakai total_price baris (sebelum diskon faktur); qtySold dalam satuan barang; grossProfit = (harga jual - harga pokok) x qty; hanya baris yang memiliki salesperson; invoiceCount adalah jumlah nota penjualan berbeda.",
      labelKey: "salespersonName",
      defaultSortBy: "revenue",
      sortableBy: ["invoiceCount", "qtySold", "revenue", "grossProfit"],
    },
  },
  purchase: {
    summary: {
      kind: "summary",
      basis:
        "invoicedAmount memakai invoice_value pembelian (setelah diskon faktur); paymentsMade adalah pembayaran pembelian yang tanggalnya berada pada periode ini; outstandingBalance adalah sisa tagihan nota pembelian pada periode ini.",
      defaultSortBy: null,
      sortableBy: [],
    },
    client: {
      kind: "rows",
      basis:
        "client adalah supplier pada data pembelian; invoicedAmount memakai invoice_value (setelah diskon faktur); invoiceCount adalah jumlah nota pembelian; outstandingBalance adalah sisa tagihan nota pada periode ini.",
      labelKey: "clientName",
      defaultSortBy: "invoicedAmount",
      sortableBy: ["invoiceCount", "invoicedAmount", "outstandingBalance"],
    },
    stock: {
      kind: "rows",
      basis:
        "amount memakai total_price baris pembelian (sebelum diskon faktur); qtyPurchased dalam satuan barang; invoiceCount adalah jumlah nota pembelian berbeda yang memuat barang.",
      labelKey: "stockName",
      defaultSortBy: "amount",
      sortableBy: ["invoiceCount", "qtyPurchased", "amount"],
    },
  },
  sales_purchase: {
    stock: {
      kind: "rows",
      basis:
        "transactionCount adalah jumlah nota penjualan berbeda + nota pembelian berbeda yang memuat barang pada periode ini; satu nota dihitung sekali per barang; retur tidak dihitung; salesAmount dan purchaseAmount memakai total_price baris (sebelum diskon faktur).",
      labelKey: "stockName",
      defaultSortBy: "transactionCount",
      sortableBy: [
        "transactionCount",
        "salesInvoiceCount",
        "purchaseInvoiceCount",
        "qtySold",
        "qtyPurchased",
        "salesAmount",
        "purchaseAmount",
      ],
    },
  },
};

export function getReportSpec(
  dataset: ReportDataset,
  groupBy: ReportGroupBy,
): ReportSpec | undefined {
  return REPORT_SPECS[dataset]?.[groupBy];
}

export function getAccessibleReportDatasets(
  permissions: string[] | null | undefined,
): ReportDataset[] {
  return REPORT_DATASETS.filter((dataset) =>
    REPORT_DATASET_PERMISSIONS[dataset].every((permission) =>
      permissions?.includes(permission),
    ),
  );
}

export function assertReportDatasetPermission(
  permissions: string[] | null | undefined,
  dataset: ReportDataset,
): void {
  const missingPermissions = REPORT_DATASET_PERMISSIONS[dataset].filter(
    (permission) => !permissions?.includes(permission),
  );
  if (missingPermissions.length > 0) {
    throw new AppError(
      `Akses ditolak: Anda tidak memiliki izin ${missingPermissions.join(", ")} untuk mengakses dataset ${dataset}.`,
      403,
    );
  }
}
