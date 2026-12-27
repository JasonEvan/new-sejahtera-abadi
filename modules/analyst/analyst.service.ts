import { AppError } from "@/lib/errors";
import type {
  ClientPayablesTableRow,
  ClientReceivablesTableRow,
  InventoryLedgerTableRow,
  ProfitTableRow,
} from "@/modules/report/report.types";
import { reportService } from "@/modules/report/report.service";
import { DEFAULT_ANALYST_TIMEZONE } from "./analyst.context";
import { analystRepository } from "./analyst.repository";
import {
  getReportSpec,
  type ReportInput,
} from "./analyst.semantic";
import {
  AssetValueInput,
  ClientMatch,
  ClientSummaryInput,
  InventoryLedgerInput,
  ItemTransactionRow,
  OutstandingInput,
  ProfitReportInput,
  PurchasesByStockRow,
  ReportRow,
  ReturnsReportInput,
  SalesByStockRow,
  StockLevelsInput,
} from "./analyst.types";
import {
  clampLimit,
  DEFAULT_TOOL_LIMIT,
  LOW_STOCK_THRESHOLD,
  normalizeDisplayDate,
  resolveDateRange,
} from "./analyst.validation";

type OutstandingKind = "receivable" | "payable";

interface ClientOutstandingRow {
  invoiceNumber: string;
  invoiceDate: string | null;
  invoiceValue: number;
  paidAmount: number;
  balanceDue: number;
  paymentDates: string[];
}

function groupOutstandingRows(
  rows: Array<ClientReceivablesTableRow | ClientPayablesTableRow>,
): ClientOutstandingRow[] {
  const byInvoice = new Map<string, ClientOutstandingRow>();

  for (const row of rows) {
    const existing = byInvoice.get(row.invoice_number);
    const paymentDate = normalizeDisplayDate(row.payment_date);

    if (!existing) {
      byInvoice.set(row.invoice_number, {
        invoiceNumber: row.invoice_number,
        invoiceDate: normalizeDisplayDate(row.invoice_date),
        invoiceValue: row.invoice_value,
        paidAmount: row.paid_amount,
        balanceDue: row.balance_due,
        paymentDates: paymentDate ? [paymentDate] : [],
      });
      continue;
    }

    existing.paidAmount += row.paid_amount;
    if (paymentDate) existing.paymentDates.push(paymentDate);
  }

  return Array.from(byInvoice.values());
}

async function resolveClient(
  clientName: string,
  clientCity?: string,
): Promise<{ client: ClientMatch } | { matches: ClientMatch[] }> {
  const matches = await analystRepository.findClientsByName(
    clientName,
    clientCity,
    5,
  );

  if (matches.length === 0) {
    return { matches: [] };
  }

  if (matches.length === 1) {
    return { client: matches[0] };
  }

  const exactMatches = matches.filter(
    (match) =>
      match.name.toLowerCase() === clientName.trim().toLowerCase() &&
      (!clientCity ||
        match.city.toLowerCase() === clientCity.trim().toLowerCase()),
  );

  if (exactMatches.length === 1) {
    return { client: exactMatches[0] };
  }

  return { matches };
}

async function getOutstanding(
  kind: OutstandingKind,
  input: OutstandingInput,
) {
  const limit = clampLimit(input.limit, DEFAULT_TOOL_LIMIT, 50);
  const includePaid = Boolean(input.includePaid);
  const clientName = input.clientName?.trim();
  const clientCity = input.clientCity?.trim();

  if (clientName) {
    const resolved = await resolveClient(clientName, clientCity);
    if ("matches" in resolved) {
      return {
        found: false,
        ambiguous: resolved.matches.length > 1,
        query: { clientName, clientCity: clientCity ?? null },
        matches: resolved.matches,
        message:
          resolved.matches.length === 0
            ? "Client tidak ditemukan."
            : "Lebih dari satu client cocok. Minta user menyebutkan kota atau nama lengkap.",
      };
    }

    const { client } = resolved;
    const rows =
      kind === "receivable"
        ? await reportService.getReceivablesByClient(client.id)
        : await reportService.getPayablesByClient(client.id);

    const detailRows = rows.filter((row) => row.invoice_number !== "TOTAL");
    const grouped = groupOutstandingRows(detailRows);
    const filtered = grouped
      .filter((row) => includePaid || row.balanceDue > 0)
      .sort((a, b) => b.balanceDue - a.balanceDue);
    const selected = filtered.slice(0, limit);
    const summary = filtered.reduce(
      (acc, row) => ({
        invoiceCount: acc.invoiceCount + 1,
        totalInvoiceValue: acc.totalInvoiceValue + row.invoiceValue,
        totalPaidAmount: acc.totalPaidAmount + row.paidAmount,
        outstandingBalance: acc.outstandingBalance + row.balanceDue,
      }),
      {
        invoiceCount: 0,
        totalInvoiceValue: 0,
        totalPaidAmount: 0,
        outstandingBalance: 0,
      },
    );

    return {
      found: true,
      client: { name: client.name, city: client.city },
      includesPaid: includePaid,
      summary,
      rows: selected,
      truncated: filtered.length > limit,
      limit,
    };
  }

  const allRows =
    kind === "receivable"
      ? await reportService.getAllReceivables()
      : await reportService.getAllPayables();
  const dataRows = allRows
    .filter((row) => row.name !== "TOTAL")
    .map((row) => ({
      name: row.name,
      invoiceValue: row.invoice_value,
      paidAmount: row.paid_amount,
      balanceDue: row.balance_due,
    }));

  const filtered = dataRows
    .filter((row) => includePaid || row.balanceDue > 0)
    .sort((a, b) => b.balanceDue - a.balanceDue);
  const selected = filtered.slice(0, limit);
  const summary = filtered.reduce(
    (acc, row) => ({
      clientCount: acc.clientCount + 1,
      totalInvoiceValue: acc.totalInvoiceValue + row.invoiceValue,
      totalPaidAmount: acc.totalPaidAmount + row.paidAmount,
      outstandingBalance: acc.outstandingBalance + row.balanceDue,
    }),
    {
      clientCount: 0,
      totalInvoiceValue: 0,
      totalPaidAmount: 0,
      outstandingBalance: 0,
    },
  );

  return {
    includesPaid: includePaid,
    summary,
    rows: selected,
    truncated: filtered.length > limit,
    limit,
  };
}

function mergeStockTransactions(
  salesRows: SalesByStockRow[],
  purchaseRows: PurchasesByStockRow[],
): ItemTransactionRow[] {
  const items = new Map<
    string,
    Omit<ItemTransactionRow, "transactionCount">
  >();

  for (const row of salesRows) {
    const existing = items.get(row.stockName);
    if (existing) {
      existing.salesInvoiceCount += row.invoiceCount;
      existing.qtySold += row.qtySold;
      existing.salesAmount += row.revenue;
      existing.unit ??= row.unit;
    } else {
      items.set(row.stockName, {
        stockName: row.stockName,
        unit: row.unit,
        salesInvoiceCount: row.invoiceCount,
        purchaseInvoiceCount: 0,
        qtySold: row.qtySold,
        qtyPurchased: 0,
        salesAmount: row.revenue,
        purchaseAmount: 0,
      });
    }
  }

  for (const row of purchaseRows) {
    const existing = items.get(row.stockName);
    if (existing) {
      existing.purchaseInvoiceCount += row.invoiceCount;
      existing.qtyPurchased += row.qtyPurchased;
      existing.purchaseAmount += row.amount;
      existing.unit ??= row.unit;
    } else {
      items.set(row.stockName, {
        stockName: row.stockName,
        unit: row.unit,
        salesInvoiceCount: 0,
        purchaseInvoiceCount: row.invoiceCount,
        qtySold: 0,
        qtyPurchased: row.qtyPurchased,
        salesAmount: 0,
        purchaseAmount: row.amount,
      });
    }
  }

  return Array.from(items.values(), (item) => ({
    ...item,
    transactionCount: item.salesInvoiceCount + item.purchaseInvoiceCount,
  }));
}

async function fetchReportRows(
  dataset: ReportInput["dataset"],
  groupBy: ReportInput["groupBy"],
  fromDate: Date,
  toDate: Date,
): Promise<ReportRow[]> {
  if (dataset === "sales") {
    if (groupBy === "client") {
      return analystRepository.getSalesByClient(fromDate, toDate);
    }
    if (groupBy === "stock") {
      return analystRepository.getSalesByStock(fromDate, toDate);
    }
    if (groupBy === "salesperson") {
      return analystRepository.getSalesBySalesperson(fromDate, toDate);
    }
  } else if (dataset === "purchase") {
    if (groupBy === "client") {
      return analystRepository.getPurchasesByClient(fromDate, toDate);
    }
    if (groupBy === "stock") {
      return analystRepository.getPurchasesByStock(fromDate, toDate);
    }
  } else if (dataset === "sales_purchase" && groupBy === "stock") {
    const [salesRows, purchaseRows] = await Promise.all([
      analystRepository.getSalesByStock(fromDate, toDate),
      analystRepository.getPurchasesByStock(fromDate, toDate),
    ]);
    return mergeStockTransactions(salesRows, purchaseRows);
  }

  throw new AppError(
    `Kombinasi dataset '${dataset}' dan groupBy '${groupBy}' tidak didukung.`,
    400,
  );
}

async function getReturnsReport(
  kind: "sales" | "purchase",
  input: ReturnsReportInput,
  timezone: string,
) {
  const period = resolveDateRange(input, timezone);
  const groupBy = input.groupBy ?? "client";
  const limit = clampLimit(input.limit, DEFAULT_TOOL_LIMIT, 50);
  const fetchLimit = limit + 1;

  const summary =
    kind === "sales"
      ? await analystRepository.getSalesReturnsOverview(
          period.fromDate,
          period.toDate,
        )
      : await analystRepository.getPurchaseReturnsOverview(
          period.fromDate,
          period.toDate,
        );

  let rows;
  if (groupBy === "stock") {
    rows =
      kind === "sales"
        ? await analystRepository.getSalesReturnsByStock(
            period.fromDate,
            period.toDate,
            fetchLimit,
          )
        : await analystRepository.getPurchaseReturnsByStock(
            period.fromDate,
            period.toDate,
            fetchLimit,
          );
  } else if (groupBy === "client") {
    rows =
      kind === "sales"
        ? await analystRepository.getSalesReturnsByClient(
            period.fromDate,
            period.toDate,
            fetchLimit,
          )
        : await analystRepository.getPurchaseReturnsByClient(
            period.fromDate,
            period.toDate,
            fetchLimit,
          );
  } else {
    throw new AppError("groupBy tidak didukung.", 400);
  }

  return {
    kind,
    period: { from: period.from, to: period.to, timezone: period.timezone },
    groupBy,
    summary,
    rows: rows.slice(0, limit),
    truncated: rows.length > limit,
    limit,
    note: "Retur dihitung berdasarkan tanggal retur (fallback ke tanggal faktur); returnValue = total_price baris retur.",
  };
}

export const analystService = {
  async getReport(
    input: ReportInput,
    timezone: string = DEFAULT_ANALYST_TIMEZONE,
  ) {
    const spec = getReportSpec(input.dataset, input.groupBy);
    if (!spec) {
      throw new AppError(
        `Kombinasi dataset '${input.dataset}' dan groupBy '${input.groupBy}' tidak didukung.`,
        400,
      );
    }

    const period = resolveDateRange(input, timezone);
    const periodResult = {
      from: period.from,
      to: period.to,
      timezone: period.timezone,
    };

    if (spec.kind === "summary") {
      if (input.dataset === "sales") {
        const metrics = await analystRepository.getSalesOverview(
          period.fromDate,
          period.toDate,
        );

        return {
          dataset: input.dataset,
          groupBy: input.groupBy,
          period: periodResult,
          basis: spec.basis,
          metrics: {
            invoiceCount: metrics.invoiceCount,
            invoicedAmount: metrics.invoicedAmount,
            averageInvoiceValue:
              metrics.invoiceCount > 0
                ? Math.round(metrics.invoicedAmount / metrics.invoiceCount)
                : 0,
            grossProfit: metrics.grossProfit,
            paymentsReceived: metrics.paymentsReceived,
            outstandingBalance: metrics.outstandingBalance,
            salesReturnCount: metrics.salesReturnCount,
          },
        };
      }

      if (input.dataset === "purchase") {
        const metrics = await analystRepository.getPurchaseOverview(
          period.fromDate,
          period.toDate,
        );

        return {
          dataset: input.dataset,
          groupBy: input.groupBy,
          period: periodResult,
          basis: spec.basis,
          metrics: {
            invoiceCount: metrics.invoiceCount,
            invoicedAmount: metrics.invoicedAmount,
            averageInvoiceValue:
              metrics.invoiceCount > 0
                ? Math.round(metrics.invoicedAmount / metrics.invoiceCount)
                : 0,
            outstandingBalance: metrics.outstandingBalance,
            paymentsMade: metrics.paymentsMade,
          },
        };
      }

      throw new AppError(
        `Dataset '${input.dataset}' tidak mendukung groupBy summary.`,
        400,
      );
    }

    const sortBy = input.sortBy ?? spec.defaultSortBy;
    if (!spec.sortableBy.includes(sortBy)) {
      throw new AppError(
        `sortBy '${sortBy}' tidak didukung untuk dataset '${input.dataset}' dan groupBy '${input.groupBy}'. Pilihan: ${spec.sortableBy.join(", ")}.`,
        400,
      );
    }

    const rawRows = await fetchReportRows(
      input.dataset,
      input.groupBy,
      period.fromDate,
      period.toDate,
    );
    const rows = [...rawRows].sort((left, right) => {
      const leftRecord = left as unknown as Record<string, unknown>;
      const rightRecord = right as unknown as Record<string, unknown>;
      const leftMetric = Number(leftRecord[sortBy] ?? 0);
      const rightMetric = Number(rightRecord[sortBy] ?? 0);
      if (rightMetric !== leftMetric) return rightMetric - leftMetric;

      return String(leftRecord[spec.labelKey] ?? "").localeCompare(
        String(rightRecord[spec.labelKey] ?? ""),
        "id",
      );
    });
    const limit = clampLimit(input.limit, DEFAULT_TOOL_LIMIT, 50);

    return {
      dataset: input.dataset,
      groupBy: input.groupBy,
      period: periodResult,
      basis: spec.basis,
      sortBy,
      rows: rows.slice(0, limit),
      truncated: rows.length > limit,
      limit,
      note: `Baris diurutkan dari ${sortBy} terbesar dan dibatasi limit; jangan menjumlahkan baris yang terpotong sebagai total keseluruhan.`,
    };
  },

  async getProfitReport(input: ProfitReportInput) {
    const limit = clampLimit(input.limit, DEFAULT_TOOL_LIMIT, 50);
    const rows = await reportService.getProfits(input.month, input.year);

    const bySalesperson = new Map<
      string,
      { name: string; invoiceCount: number; invoiceValue: number; profit: number }
    >();
    const invoices: Array<{
      salesperson: string;
      invoiceNumber: string;
      invoiceDate: string;
      clientName: string;
      clientCity: string | null;
      invoiceValue: number;
      profit: number;
    }> = [];

    let currentSalesperson = "Tanpa sales";
    let totalInvoiceValue = 0;
    let totalProfit = 0;

    for (const row of rows as ProfitTableRow[]) {
      const isInvoiceRow = row.row_number !== undefined;
      if (isInvoiceRow) {
        const invoiceValue = row.invoice_value ?? 0;
        const profit = row.invoice_profit ?? 0;

        totalInvoiceValue += invoiceValue;
        totalProfit += profit;

        const group = bySalesperson.get(currentSalesperson) ?? {
          name: currentSalesperson,
          invoiceCount: 0,
          invoiceValue: 0,
          profit: 0,
        };
        group.invoiceCount += 1;
        group.invoiceValue += invoiceValue;
        group.profit += profit;
        bySalesperson.set(currentSalesperson, group);

        invoices.push({
          salesperson: currentSalesperson,
          invoiceNumber: row.invoice_number,
          invoiceDate: row.invoice_date,
          clientName: row.client_name,
          clientCity: row.client_city,
          invoiceValue,
          profit,
        });
        continue;
      }

      const isSalespersonHeader =
        Boolean(row.invoice_number) &&
        row.invoice_number !== "TOTAL" &&
        row.invoice_value === null &&
        row.invoice_profit === null;

      if (isSalespersonHeader) {
        currentSalesperson = row.invoice_number;
      }
    }

    invoices.sort((a, b) => b.profit - a.profit);

    return {
      month: input.month,
      year: input.year,
      summary: {
        invoiceCount: invoices.length,
        totalInvoiceValue,
        totalProfit,
      },
      bySalesperson: Array.from(bySalesperson.values()).sort(
        (a, b) => b.profit - a.profit,
      ),
      topInvoices: invoices.slice(0, limit),
      truncated: invoices.length > limit,
      limit,
      note: "Mengikuti laporan laba yang ada: hanya nota dengan salesperson dan belum memperhitungkan retur.",
    };
  },

  getReceivables(input: OutstandingInput = {}) {
    return getOutstanding("receivable", input);
  },

  getPayables(input: OutstandingInput = {}) {
    return getOutstanding("payable", input);
  },

  async getStockLevels(
    input: StockLevelsInput = {},
    timezone: string = DEFAULT_ANALYST_TIMEZONE,
  ) {
    const limit = clampLimit(input.limit, 50, 100);
    const lowStockOnly = Boolean(input.lowStockOnly);
    const rows = await analystRepository.getStockLevels({
      search: input.search?.trim() || undefined,
      lowStockOnly,
      limit: limit + 1,
      threshold: LOW_STOCK_THRESHOLD,
    });

    return {
      timezone,
      lowStockThreshold: LOW_STOCK_THRESHOLD,
      lowStockOnly,
      rows: rows.slice(0, limit),
      truncated: rows.length > limit,
      limit,
    };
  },

  async getInventoryLedger(
    input: InventoryLedgerInput,
    timezone: string = DEFAULT_ANALYST_TIMEZONE,
  ) {
    const stockName = input.stockName.trim();
    if (!stockName) {
      throw new AppError("Nama barang wajib diisi.", 400);
    }

    const limit = clampLimit(input.limit, 50, 100);
    const matches = await analystRepository.findStocksByName(stockName, 5);
    const exactMatch = matches.find(
      (match) => match.name.toLowerCase() === stockName.toLowerCase(),
    );

    if (!exactMatch && matches.length !== 1) {
      return {
        found: false,
        ambiguous: matches.length > 1,
        query: stockName,
        matches,
        message:
          matches.length === 0
            ? "Barang tidak ditemukan."
            : "Lebih dari satu barang cocok. Minta user menyebutkan nama barang yang lebih spesifik.",
      };
    }

    const stock = exactMatch ?? matches[0];
    const rows = await reportService.getInventoryLedgers(stock.id);
    const openingRow = rows[0] as InventoryLedgerTableRow | undefined;
    const totalRow = rows[rows.length - 1] as InventoryLedgerTableRow | undefined;
    const transactions = rows
      .slice(1, -1)
      .map((row) => ({
        ...row,
        invoice_date: normalizeDisplayDate(row.invoice_date),
      }));
    const selected = transactions.slice(-limit);

    return {
      found: true,
      stock: { name: stock.name, unit: stock.unit },
      timezone,
      summary: {
        openingStock: openingRow?.final_qty ?? 0,
        totalQtyIn: totalRow?.qty_in ?? 0,
        totalQtyOut: totalRow?.qty_out ?? 0,
        endingStock: totalRow?.final_qty ?? 0,
        transactionCount: transactions.length,
      },
      rows: selected,
      truncated: transactions.length > limit,
      limit,
      note: "rows berisi transaksi terbaru dalam urutan kronologis; saldo akhir tiap baris (final_qty) dihitung dari seluruh riwayat.",
    };
  },

  async getAssetValue(input: AssetValueInput = {}) {
    const limit = clampLimit(input.limit, DEFAULT_TOOL_LIMIT, 50);
    const { items, grandTotalAssetValue } =
      await reportService.getAssetValues();
    const sorted = [...items].sort((a, b) => b.totalValue - a.totalValue);

    return {
      grandTotalAssetValue,
      itemCount: sorted.length,
      items: sorted.slice(0, limit),
      truncated: sorted.length > limit,
      limit,
    };
  },

  getSalesReturnsReport(
    input: ReturnsReportInput = {},
    timezone: string = DEFAULT_ANALYST_TIMEZONE,
  ) {
    return getReturnsReport("sales", input, timezone);
  },

  getPurchaseReturnsReport(
    input: ReturnsReportInput = {},
    timezone: string = DEFAULT_ANALYST_TIMEZONE,
  ) {
    return getReturnsReport("purchase", input, timezone);
  },

  async getClientSummary(input: ClientSummaryInput) {
    const clientName = input.clientName.trim();
    if (!clientName) {
      throw new AppError("Nama client wajib diisi.", 400);
    }

    const clientCity = input.clientCity?.trim() || undefined;
    const matches = await analystRepository.findClientSummariesByName(
      clientName,
      clientCity,
      5,
    );

    if (matches.length === 0) {
      return {
        found: false,
        ambiguous: false,
        query: { clientName, clientCity: clientCity ?? null },
        matches: [],
        message: "Client tidak ditemukan.",
      };
    }

    const exactMatches = matches.filter(
      (match) =>
        match.name.toLowerCase() === clientName.toLowerCase() &&
        (!clientCity ||
          match.city.toLowerCase() === clientCity.toLowerCase()),
    );
    const resolved =
      exactMatches.length === 1
        ? exactMatches[0]
        : matches.length === 1
          ? matches[0]
          : undefined;

    if (!resolved) {
      return {
        found: false,
        ambiguous: true,
        query: { clientName, clientCity: clientCity ?? null },
        matches: matches.map((match) => ({
          name: match.name,
          city: match.city,
        })),
        message:
          "Lebih dari satu client cocok. Minta user menyebutkan kota atau nama lengkap.",
      };
    }

    return {
      found: true,
      client: {
        name: resolved.name,
        city: resolved.city,
        initialReceivableBalance: resolved.initialReceivableBalance,
        endingReceivableBalance: resolved.endingReceivableBalance,
        initialPayableBalance: resolved.initialPayableBalance,
        endingPayableBalance: resolved.endingPayableBalance,
      },
      note: "Saldo berasal dari data master client yang tersimpan saat ini; data kontak tidak disertakan.",
    };
  },
};
