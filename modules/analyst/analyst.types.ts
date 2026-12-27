import type { UIMessage } from "ai";

export type SalesGroupBy = "client" | "stock" | "salesperson";

export interface AnalystThreadSummary {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface AnalystThreadDetail extends AnalystThreadSummary {
  messages: UIMessage[];
}

export interface DateRangeInput {
  from?: string;
  to?: string;
}

export interface SalesReportInput extends DateRangeInput {
  groupBy: SalesGroupBy;
  limit?: number;
}

export interface ProfitReportInput {
  month: number;
  year: number;
  limit?: number;
}

export interface OutstandingInput {
  clientName?: string;
  clientCity?: string;
  includePaid?: boolean;
  limit?: number;
}

export interface StockLevelsInput {
  search?: string;
  lowStockOnly?: boolean;
  limit?: number;
}

export interface InventoryLedgerInput {
  stockName: string;
  limit?: number;
}

export interface AssetValueInput {
  limit?: number;
}

export interface SalesOverviewMetrics {
  invoiceCount: number;
  invoicedAmount: number;
  outstandingBalance: number;
  grossProfit: number;
  paymentsReceived: number;
  salesReturnCount: number;
}

export interface SalesByClientRow {
  clientName: string;
  clientCity: string;
  invoiceCount: number;
  invoicedAmount: number;
  outstandingBalance: number;
}

export interface SalesByStockRow {
  stockName: string;
  unit: string | null;
  qtySold: number;
  revenue: number;
  grossProfit: number;
}

export interface SalesBySalespersonRow {
  salespersonName: string;
  invoiceCount: number;
  qtySold: number;
  revenue: number;
  grossProfit: number;
}

export type SalesReportRow =
  | SalesByClientRow
  | SalesByStockRow
  | SalesBySalespersonRow;

export interface ClientMatch {
  id: number;
  name: string;
  city: string;
}

export interface StockMatch {
  id: number;
  name: string;
  unit: string;
}

export interface StockLevelRow {
  id: number;
  name: string;
  unit: string;
  initialStock: number;
  endingStock: number;
  productPrice: number;
  sellingPrice: number | null;
  capitalCost: number;
}
