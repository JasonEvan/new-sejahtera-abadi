import { createTool } from "@mastra/core/tools";
import { readAnalystContext } from "@/modules/analyst/analyst.context";
import {
  assertAnalystToolPermission,
  getAllowedAnalystToolNames,
  type AnalystToolName,
} from "@/modules/analyst/analyst.permissions";
import { assertReportDatasetPermission } from "@/modules/analyst/analyst.semantic";
import { analystService } from "@/modules/analyst/analyst.service";
import { queryTransactions, transactionQuerySchema } from "@/modules/analyst/analyst.query";
import {
  assetValueInputSchema,
  clientSummaryInputSchema,
  inventoryLedgerInputSchema,
  outstandingInputSchema,
  profitReportInputSchema,
  reportInputSchema,
  returnsReportInputSchema,
  stockLevelsInputSchema,
} from "@/modules/analyst/analyst.validation";

export const analystTools = {
  get_report: createTool({
    id: "get_report",
    description:
      "Semantic reporting tool for flexible business analysis. Always provide every field: from and to (YYYY-MM-DD in company timezone; compute them from the current date in your instructions for relative periods such as 'bulan ini'), dataset, groupBy, sortBy ('default' for default order or groupBy summary, otherwise a supported metric), and limit (1-50; use 20 if unsure; ignored for summary). Supported combinations: dataset 'sales' with groupBy 'summary' (invoiceCount, invoicedAmount, averageInvoiceValue, grossProfit, paymentsReceived, outstandingBalance, salesReturnCount), 'client' (rows: clientName, clientCity, invoiceCount, invoicedAmount, outstandingBalance; sortBy invoiceCount/invoicedAmount/outstandingBalance), 'stock' (rows: stockName, unit, invoiceCount, qtySold, revenue, grossProfit; sortBy invoiceCount/qtySold/revenue/grossProfit), or 'salesperson' (rows: salespersonName, invoiceCount, qtySold, revenue, grossProfit; sortBy invoiceCount/qtySold/revenue/grossProfit). dataset 'purchase' with groupBy 'summary' (invoiceCount, invoicedAmount, averageInvoiceValue, outstandingBalance, paymentsMade), 'client' (supplier rows: clientName, clientCity, invoiceCount, invoicedAmount, outstandingBalance; sortBy invoiceCount/invoicedAmount/outstandingBalance), or 'stock' (rows: stockName, unit, invoiceCount, qtyPurchased, amount; sortBy invoiceCount/qtyPurchased/amount). dataset 'sales_purchase' supports only groupBy 'stock' (rows: stockName, unit, transactionCount, salesInvoiceCount, purchaseInvoiceCount, qtySold, qtyPurchased, salesAmount, purchaseAmount; sortBy transactionCount/salesInvoiceCount/purchaseInvoiceCount/qtySold/qtyPurchased/salesAmount/purchaseAmount) and combines distinct sales and purchase invoices per item, excluding returns; use it for questions like items with the most sales+purchase transactions. Row results are sorted descending by sortBy (default depends on dataset/groupBy) and limited to limit rows with truncated flag; do not sum truncated rows as totals.",
    inputSchema: reportInputSchema,
    execute: async (input, context) => {
      const { permissions, timezone } = readAnalystContext(
        context?.requestContext,
      );
      assertAnalystToolPermission(permissions, "get_report");
      assertReportDatasetPermission(permissions, input.dataset);
      return analystService.getReport(
        {
          dataset: input.dataset,
          groupBy: input.groupBy,
          from: input.from,
          to: input.to,
          sortBy: input.sortBy === "default" ? undefined : input.sortBy,
          limit: input.limit,
        },
        timezone,
      );
    },
  }),

  query_transactions: createTool({
    id: "query_transactions",
    description:
      "Explore sales or purchase invoice lines: historical unit prices, client/supplier and item breakdowns, trends, distinct values and invoice details. from/to inclusive YYYY-MM-DD or both null for all retained history. Use [] for unused arrays, offset 0, limit 50. Item/client name filters keep matching names separate; clientName includes city. Not net invoice totals or returns.",
    inputSchema: transactionQuerySchema,
    execute: async (input, context) => {
      const session = readAnalystContext(context?.requestContext);
      assertAnalystToolPermission(session.permissions, "query_transactions");
      return queryTransactions(input, session);
    },
  }),

  get_profit_report: createTool({
    id: "get_profit_report",
    description:
      "Get a monthly profit report matching the existing Laporan Laba Rugi: total invoice value, total profit, breakdown by salesperson, and top invoices by profit. Only invoices with a salesperson are included and returns are not deducted. month is 1-12 and year is four digits. Returns at most limit invoices and marks truncated when more exist.",
    inputSchema: profitReportInputSchema,
    execute: async (input, context) => {
      const { permissions } = readAnalystContext(context?.requestContext);
      assertAnalystToolPermission(permissions, "get_profit_report");
      return analystService.getProfitReport(input);
    },
  }),

  get_receivables: createTool({
    id: "get_receivables",
    description:
      "Get outstanding sales receivables (piutang). Without clientName, returns per-client aggregates sorted by balance due. With clientName (and optional clientCity to disambiguate), returns invoice-level details for that client. By default only outstanding invoices with balance_due > 0 are included; set includePaid true to include paid ones. Returns ambiguous matches with their names and cities instead of guessing.",
    inputSchema: outstandingInputSchema,
    execute: async (input, context) => {
      const { permissions } = readAnalystContext(context?.requestContext);
      assertAnalystToolPermission(permissions, "get_receivables");
      return analystService.getReceivables({
        clientName: input.clientName ?? undefined,
        clientCity: input.clientCity ?? undefined,
        includePaid: input.includePaid,
        limit: input.limit,
      });
    },
  }),

  get_payables: createTool({
    id: "get_payables",
    description:
      "Get outstanding purchase payables (utang). Without clientName, returns per-client aggregates sorted by balance due. With clientName (and optional clientCity to disambiguate), returns invoice-level details for that client. By default only outstanding invoices with balance_due > 0 are included; set includePaid true to include paid ones. Returns ambiguous matches with their names and cities instead of guessing.",
    inputSchema: outstandingInputSchema,
    execute: async (input, context) => {
      const { permissions } = readAnalystContext(context?.requestContext);
      assertAnalystToolPermission(permissions, "get_payables");
      return analystService.getPayables({
        clientName: input.clientName ?? undefined,
        clientCity: input.clientCity ?? undefined,
        includePaid: input.includePaid,
        limit: input.limit,
      });
    },
  }),

  get_stock_levels: createTool({
    id: "get_stock_levels",
    description:
      "List stock items with ending_stock, initial_stock, product price, selling price, capital cost, and unit. Optional search filters by item name (partial match). lowStockOnly limits to ending_stock <= 5 and sorts by lowest stock first; otherwise rows are sorted by name. Returns at most limit items (1-100, default 50).",
    inputSchema: stockLevelsInputSchema,
    execute: async (input, context) => {
      const { permissions, timezone } = readAnalystContext(
        context?.requestContext,
      );
      assertAnalystToolPermission(permissions, "get_stock_levels");
      return analystService.getStockLevels(
        {
          search: input.search ?? undefined,
          lowStockOnly: input.lowStockOnly,
          limit: input.limit,
        },
        timezone,
      );
    },
  }),

  get_inventory_ledger: createTool({
    id: "get_inventory_ledger",
    description:
      "Get the inventory card (kartu persediaan) for one stock item: opening stock, total qty in, total qty out, ending stock, and the most recent transactions with running final_qty. stockName is required and accepts a partial name; if multiple items match, the tool returns the candidates without guessing. Returns at most limit recent transactions (1-100, default 50).",
    inputSchema: inventoryLedgerInputSchema,
    execute: async (input, context) => {
      const { permissions, timezone } = readAnalystContext(
        context?.requestContext,
      );
      assertAnalystToolPermission(permissions, "get_inventory_ledger");
      return analystService.getInventoryLedger(
        { stockName: input.stockName, limit: input.limit },
        timezone,
      );
    },
  }),

  get_asset_value: createTool({
    id: "get_asset_value",
    description:
      "Get the inventory asset value report: grand total asset value and items sorted by total value (ending_stock * product_price). Returns at most limit top items (1-50, default 20) and marks truncated when more exist.",
    inputSchema: assetValueInputSchema,
    execute: async (input, context) => {
      const { permissions } = readAnalystContext(context?.requestContext);
      assertAnalystToolPermission(permissions, "get_asset_value");
      return analystService.getAssetValue({ limit: input.limit });
    },
  }),

  get_sales_returns_report: createTool({
    id: "get_sales_returns_report",
    description:
      "Get a sales returns (retur penjualan) report for a date range: summary with return count, affected invoice count, returned quantity, and return value, plus top rows grouped by client (default) or stock. Dates are YYYY-MM-DD and default to the current month-to-date. Returns at most limit rows (1-50, default 20) and marks truncated when more exist.",
    inputSchema: returnsReportInputSchema,
    execute: async (input, context) => {
      const { permissions, timezone } = readAnalystContext(
        context?.requestContext,
      );
      assertAnalystToolPermission(permissions, "get_sales_returns_report");
      return analystService.getSalesReturnsReport(
        {
          from: input.from,
          to: input.to,
          groupBy: input.groupBy,
          limit: input.limit,
        },
        timezone,
      );
    },
  }),

  get_purchase_returns_report: createTool({
    id: "get_purchase_returns_report",
    description:
      "Get a purchase returns (retur pembelian) report for a date range: summary with return count, affected invoice count, returned quantity, and return value, plus top rows grouped by client (default) or stock. Dates are YYYY-MM-DD and default to the current month-to-date. Returns at most limit rows (1-50, default 20) and marks truncated when more exist.",
    inputSchema: returnsReportInputSchema,
    execute: async (input, context) => {
      const { permissions, timezone } = readAnalystContext(
        context?.requestContext,
      );
      assertAnalystToolPermission(permissions, "get_purchase_returns_report");
      return analystService.getPurchaseReturnsReport(
        {
          from: input.from,
          to: input.to,
          groupBy: input.groupBy,
          limit: input.limit,
        },
        timezone,
      );
    },
  }),

  get_client_summary: createTool({
    id: "get_client_summary",
    description:
      "Look up a client by name (partial name allowed; optional clientCity to disambiguate) and return stored master balances: initial and ending receivable balance, initial and ending payable balance. If multiple clients match, returns candidate names and cities instead of guessing. Does not return contact details.",
    inputSchema: clientSummaryInputSchema,
    execute: async (input, context) => {
      const { permissions } = readAnalystContext(context?.requestContext);
      assertAnalystToolPermission(permissions, "get_client_summary");
      return analystService.getClientSummary({
        clientName: input.clientName,
        clientCity: input.clientCity ?? undefined,
      });
    },
  }),
};

export function getAllowedAnalystTools(permissions: string[]) {
  const allowed = getAllowedAnalystToolNames(permissions);
  const result: Record<
    string,
    (typeof analystTools)[AnalystToolName]
  > = {};

  for (const toolName of allowed) {
    result[toolName] = analystTools[toolName];
  }

  return result;
}
