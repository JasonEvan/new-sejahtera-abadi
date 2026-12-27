import { createTool } from "@mastra/core/tools";
import { readAnalystContext } from "@/modules/analyst/analyst.context";
import {
  assertAnalystToolPermission,
  getAllowedAnalystToolNames,
  type AnalystToolName,
} from "@/modules/analyst/analyst.permissions";
import { analystService } from "@/modules/analyst/analyst.service";
import {
  assetValueInputSchema,
  clientSummaryInputSchema,
  dateRangeInputSchema,
  inventoryLedgerInputSchema,
  outstandingInputSchema,
  profitReportInputSchema,
  purchaseReportInputSchema,
  returnsReportInputSchema,
  salesReportInputSchema,
  stockLevelsInputSchema,
} from "@/modules/analyst/analyst.validation";

export const analystTools = {
  get_business_overview: createTool({
    id: "get_business_overview",
    description:
      "Get a read-only sales overview for a date range in the company timezone: invoiced amount (omzet), gross profit, invoice count, average invoice value, payments received in the period, outstanding balance of invoices in the period, and sales return count. Dates are YYYY-MM-DD and default to the current month-to-date. Use this for total omzet, profit, or period summary questions.",
    inputSchema: dateRangeInputSchema,
    execute: async (input, context) => {
      const { permissions, timezone } = readAnalystContext(
        context?.requestContext,
      );
      assertAnalystToolPermission(permissions, "get_business_overview");
      return analystService.getBusinessOverview(input, timezone);
    },
  }),

  get_sales_report: createTool({
    id: "get_sales_report",
    description:
      "Get top sales breakdown for a date range grouped by client, stock item, or salesperson, sorted by revenue descending. For client, revenue is invoice_value after invoice discount. For stock and salesperson, revenue is the sum of line total_price before invoice discount. Dates are YYYY-MM-DD and default to the current month-to-date. Returns at most limit rows and marks truncated when more exist.",
    inputSchema: salesReportInputSchema,
    execute: async (input, context) => {
      const { permissions, timezone } = readAnalystContext(
        context?.requestContext,
      );
      assertAnalystToolPermission(permissions, "get_sales_report");
      return analystService.getSalesReport(input, timezone);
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
      return analystService.getReceivables(input);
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
      return analystService.getPayables(input);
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
      return analystService.getStockLevels(input, timezone);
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
      return analystService.getInventoryLedger(input, timezone);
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
      return analystService.getAssetValue(input);
    },
  }),

  get_purchase_report: createTool({
    id: "get_purchase_report",
    description:
      "Get a purchase (pembelian) report for a date range in the company timezone. groupBy 'summary' (default) returns purchase invoice count, invoiced amount, average invoice value, outstanding balance, and payments made in the period. groupBy 'client' returns top suppliers by invoiced amount; groupBy 'stock' returns top purchased items by line amount. Dates are YYYY-MM-DD and default to the current month-to-date. Returns at most limit rows (1-50, default 20) and marks truncated when more exist.",
    inputSchema: purchaseReportInputSchema,
    execute: async (input, context) => {
      const { permissions, timezone } = readAnalystContext(
        context?.requestContext,
      );
      assertAnalystToolPermission(permissions, "get_purchase_report");
      return analystService.getPurchaseReport(input, timezone);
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
      return analystService.getSalesReturnsReport(input, timezone);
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
      return analystService.getPurchaseReturnsReport(input, timezone);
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
      return analystService.getClientSummary(input);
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
