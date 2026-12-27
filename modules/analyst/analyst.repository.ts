import {
  clients,
  sales_order_lines,
  sales_orders,
  sales_payments,
  sales_returns,
  salespersons,
  stocks,
} from "@/drizzle/schema";
import db from "@/lib/drizzle";
import { and, asc, desc, eq, gte, ilike, lte, sql, type SQL } from "drizzle-orm";
import {
  SalesByClientRow,
  SalesBySalespersonRow,
  SalesByStockRow,
  SalesOverviewMetrics,
  ClientMatch,
  StockMatch,
  StockLevelRow,
} from "./analyst.types";

function namePattern(value: string): string {
  return `%${value.trim().replace(/[\\%_]/g, "\\$&")}%`;
}

export const analystRepository = {
  async getSalesOverview(
    fromDate: Date,
    toDate: Date,
  ): Promise<SalesOverviewMetrics> {
    const invoiceDateFilter = and(
      gte(sales_orders.invoice_date, fromDate),
      lte(sales_orders.invoice_date, toDate),
    );

    const [salesRows, profitRows, paymentRows, returnRows] = await Promise.all([
      db
        .select({
          invoiceCount: sql<number>`COUNT(*)`.mapWith(Number),
          invoicedAmount:
            sql<number>`COALESCE(SUM(${sales_orders.invoice_value}), 0)`.mapWith(
              Number,
            ),
          outstandingBalance:
            sql<number>`COALESCE(SUM(${sales_orders.balance_due}), 0)`.mapWith(
              Number,
            ),
        })
        .from(sales_orders)
        .where(invoiceDateFilter),
      db
        .select({
          grossProfit:
            sql<number>`COALESCE(SUM((${sales_order_lines.price} - COALESCE(${stocks.product_price}, 0)) * ${sales_order_lines.qty}), 0)`.mapWith(
              Number,
            ),
        })
        .from(sales_order_lines)
        .innerJoin(
          sales_orders,
          eq(sales_order_lines.sales_order_id, sales_orders.id),
        )
        .leftJoin(stocks, eq(sales_order_lines.stock_id, stocks.id))
        .where(invoiceDateFilter),
      db
        .select({
          paymentsReceived:
            sql<number>`COALESCE(SUM(${sales_payments.paid_amount}), 0)`.mapWith(
              Number,
            ),
        })
        .from(sales_payments)
        .where(
          and(
            gte(sales_payments.payment_date, fromDate),
            lte(sales_payments.payment_date, toDate),
          ),
        ),
      db
        .select({
          salesReturnCount: sql<number>`COUNT(*)`.mapWith(Number),
        })
        .from(sales_returns)
        .where(
          and(
            gte(sales_returns.return_date, fromDate),
            lte(sales_returns.return_date, toDate),
          ),
        ),
    ]);

    return {
      invoiceCount: salesRows[0]?.invoiceCount ?? 0,
      invoicedAmount: salesRows[0]?.invoicedAmount ?? 0,
      outstandingBalance: salesRows[0]?.outstandingBalance ?? 0,
      grossProfit: profitRows[0]?.grossProfit ?? 0,
      paymentsReceived: paymentRows[0]?.paymentsReceived ?? 0,
      salesReturnCount: returnRows[0]?.salesReturnCount ?? 0,
    };
  },

  async getSalesByClient(
    fromDate: Date,
    toDate: Date,
    limit: number,
  ): Promise<SalesByClientRow[]> {
    const revenueSql = sql<number>`COALESCE(SUM(${sales_orders.invoice_value}), 0)`;

    return db
      .select({
        clientName: clients.name,
        clientCity: clients.city,
        invoiceCount: sql<number>`COUNT(*)`.mapWith(Number),
        invoicedAmount: revenueSql.mapWith(Number),
        outstandingBalance:
          sql<number>`COALESCE(SUM(${sales_orders.balance_due}), 0)`.mapWith(
            Number,
          ),
      })
      .from(sales_orders)
      .innerJoin(clients, eq(sales_orders.client_id, clients.id))
      .where(
        and(
          gte(sales_orders.invoice_date, fromDate),
          lte(sales_orders.invoice_date, toDate),
        ),
      )
      .groupBy(clients.id, clients.name, clients.city)
      .orderBy(desc(sql`COALESCE(SUM(${sales_orders.invoice_value}), 0)`))
      .limit(limit);
  },

  async getSalesByStock(
    fromDate: Date,
    toDate: Date,
    limit: number,
  ): Promise<SalesByStockRow[]> {
    return db
      .select({
        stockName: sql<string>`COALESCE(${stocks.name}, 'Tanpa barang')`,
        unit: stocks.unit,
        qtySold: sql<number>`COALESCE(SUM(${sales_order_lines.qty}), 0)`.mapWith(
          Number,
        ),
        revenue:
          sql<number>`COALESCE(SUM(${sales_order_lines.total_price}), 0)`.mapWith(
            Number,
          ),
        grossProfit:
          sql<number>`COALESCE(SUM((${sales_order_lines.price} - COALESCE(${stocks.product_price}, 0)) * ${sales_order_lines.qty}), 0)`.mapWith(
            Number,
          ),
      })
      .from(sales_order_lines)
      .innerJoin(
        sales_orders,
        eq(sales_order_lines.sales_order_id, sales_orders.id),
      )
      .leftJoin(stocks, eq(sales_order_lines.stock_id, stocks.id))
      .where(
        and(
          gte(sales_orders.invoice_date, fromDate),
          lte(sales_orders.invoice_date, toDate),
        ),
      )
      .groupBy(stocks.id, stocks.name, stocks.unit)
      .orderBy(desc(sql`COALESCE(SUM(${sales_order_lines.total_price}), 0)`))
      .limit(limit);
  },

  async getSalesBySalesperson(
    fromDate: Date,
    toDate: Date,
    limit: number,
  ): Promise<SalesBySalespersonRow[]> {
    return db
      .select({
        salespersonName: salespersons.name,
        invoiceCount:
          sql<number>`COUNT(DISTINCT ${sales_order_lines.sales_order_id})`.mapWith(
            Number,
          ),
        qtySold: sql<number>`COALESCE(SUM(${sales_order_lines.qty}), 0)`.mapWith(
          Number,
        ),
        revenue:
          sql<number>`COALESCE(SUM(${sales_order_lines.total_price}), 0)`.mapWith(
            Number,
          ),
        grossProfit:
          sql<number>`COALESCE(SUM((${sales_order_lines.price} - COALESCE(${stocks.product_price}, 0)) * ${sales_order_lines.qty}), 0)`.mapWith(
            Number,
          ),
      })
      .from(sales_order_lines)
      .innerJoin(
        sales_orders,
        eq(sales_order_lines.sales_order_id, sales_orders.id),
      )
      .innerJoin(
        salespersons,
        eq(sales_order_lines.salesperson_id, salespersons.id),
      )
      .leftJoin(stocks, eq(sales_order_lines.stock_id, stocks.id))
      .where(
        and(
          gte(sales_orders.invoice_date, fromDate),
          lte(sales_orders.invoice_date, toDate),
        ),
      )
      .groupBy(salespersons.id, salespersons.name)
      .orderBy(desc(sql`COALESCE(SUM(${sales_order_lines.total_price}), 0)`))
      .limit(limit);
  },

  findClientsByName(
    query: string,
    city: string | undefined,
    limit: number,
  ): Promise<ClientMatch[]> {
    const conditions: SQL[] = [ilike(clients.name, namePattern(query))];
    if (city?.trim()) {
      conditions.push(ilike(clients.city, namePattern(city)));
    }

    return db
      .select({ id: clients.id, name: clients.name, city: clients.city })
      .from(clients)
      .where(and(...conditions))
      .orderBy(asc(clients.name), asc(clients.city))
      .limit(limit);
  },

  findStocksByName(query: string, limit: number): Promise<StockMatch[]> {
    return db
      .select({ id: stocks.id, name: stocks.name, unit: stocks.unit })
      .from(stocks)
      .where(ilike(stocks.name, namePattern(query)))
      .orderBy(asc(stocks.name))
      .limit(limit);
  },

  getStockLevels({
    search,
    lowStockOnly,
    limit,
    threshold,
  }: {
    search?: string;
    lowStockOnly?: boolean;
    limit: number;
    threshold: number;
  }): Promise<StockLevelRow[]> {
    const conditions: SQL[] = [];
    if (search?.trim()) {
      conditions.push(ilike(stocks.name, namePattern(search)));
    }
    if (lowStockOnly) {
      conditions.push(lte(stocks.ending_stock, threshold));
    }

    return db
      .select({
        id: stocks.id,
        name: stocks.name,
        unit: stocks.unit,
        initialStock: stocks.initial_stock,
        endingStock: stocks.ending_stock,
        productPrice: stocks.product_price,
        sellingPrice: stocks.selling_price,
        capitalCost: stocks.capital_cost,
      })
      .from(stocks)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(
        lowStockOnly ? asc(stocks.ending_stock) : asc(stocks.name),
        asc(stocks.name),
      )
      .limit(limit);
  },
};
