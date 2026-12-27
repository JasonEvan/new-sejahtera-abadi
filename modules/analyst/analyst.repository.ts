import {
  clients,
  purchase_order_lines,
  purchase_orders,
  purchase_payments,
  purchase_return_lines,
  purchase_returns,
  sales_order_lines,
  sales_orders,
  sales_payments,
  sales_return_lines,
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
  ClientSummaryMatch,
  PurchaseOverviewMetrics,
  PurchasesByClientRow,
  PurchasesByStockRow,
  ReturnSummaryMetrics,
  ReturnsByClientRow,
  ReturnsByStockRow,
  StockMatch,
  StockLevelRow,
} from "./analyst.types";

function namePattern(value: string): string {
  return `%${value.trim().replace(/[\\%_]/g, "\\$&")}%`;
}

function salesReturnDateFilter(fromDate: Date, toDate: Date) {
  const returnDate = sql`COALESCE(${sales_returns.return_date}, ${sales_orders.invoice_date})`;
  return and(
    gte(returnDate, fromDate.toISOString()),
    lte(returnDate, toDate.toISOString()),
  );
}

function purchaseReturnDateFilter(fromDate: Date, toDate: Date) {
  const returnDate = sql`COALESCE(${purchase_returns.return_date}, ${purchase_orders.invoice_date})`;
  return and(
    gte(returnDate, fromDate.toISOString()),
    lte(returnDate, toDate.toISOString()),
  );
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

  async getPurchaseOverview(
    fromDate: Date,
    toDate: Date,
  ): Promise<PurchaseOverviewMetrics> {
    const invoiceDateFilter = and(
      gte(purchase_orders.invoice_date, fromDate),
      lte(purchase_orders.invoice_date, toDate),
    );

    const [invoiceRows, paymentRows] = await Promise.all([
      db
        .select({
          invoiceCount: sql<number>`COUNT(*)`.mapWith(Number),
          invoicedAmount:
            sql<number>`COALESCE(SUM(${purchase_orders.invoice_value}), 0)`.mapWith(
              Number,
            ),
          outstandingBalance:
            sql<number>`COALESCE(SUM(${purchase_orders.balance_due}), 0)`.mapWith(
              Number,
            ),
        })
        .from(purchase_orders)
        .where(invoiceDateFilter),
      db
        .select({
          paymentsMade:
            sql<number>`COALESCE(SUM(${purchase_payments.paid_amount}), 0)`.mapWith(
              Number,
            ),
        })
        .from(purchase_payments)
        .where(
          and(
            gte(purchase_payments.payment_date, fromDate),
            lte(purchase_payments.payment_date, toDate),
          ),
        ),
    ]);

    return {
      invoiceCount: invoiceRows[0]?.invoiceCount ?? 0,
      invoicedAmount: invoiceRows[0]?.invoicedAmount ?? 0,
      outstandingBalance: invoiceRows[0]?.outstandingBalance ?? 0,
      paymentsMade: paymentRows[0]?.paymentsMade ?? 0,
    };
  },

  async getPurchasesByClient(
    fromDate: Date,
    toDate: Date,
    limit: number,
  ): Promise<PurchasesByClientRow[]> {
    return db
      .select({
        clientName: clients.name,
        clientCity: clients.city,
        invoiceCount: sql<number>`COUNT(*)`.mapWith(Number),
        invoicedAmount:
          sql<number>`COALESCE(SUM(${purchase_orders.invoice_value}), 0)`.mapWith(
            Number,
          ),
        outstandingBalance:
          sql<number>`COALESCE(SUM(${purchase_orders.balance_due}), 0)`.mapWith(
            Number,
          ),
      })
      .from(purchase_orders)
      .innerJoin(clients, eq(purchase_orders.client_id, clients.id))
      .where(
        and(
          gte(purchase_orders.invoice_date, fromDate),
          lte(purchase_orders.invoice_date, toDate),
        ),
      )
      .groupBy(clients.id, clients.name, clients.city)
      .orderBy(desc(sql`COALESCE(SUM(${purchase_orders.invoice_value}), 0)`))
      .limit(limit);
  },

  async getPurchasesByStock(
    fromDate: Date,
    toDate: Date,
    limit: number,
  ): Promise<PurchasesByStockRow[]> {
    return db
      .select({
        stockName: sql<string>`COALESCE(${stocks.name}, 'Tanpa barang')`,
        unit: stocks.unit,
        qtyPurchased:
          sql<number>`COALESCE(SUM(${purchase_order_lines.qty}), 0)`.mapWith(
            Number,
          ),
        amount:
          sql<number>`COALESCE(SUM(${purchase_order_lines.total_price}), 0)`.mapWith(
            Number,
          ),
      })
      .from(purchase_order_lines)
      .innerJoin(
        purchase_orders,
        eq(purchase_order_lines.purchase_order_id, purchase_orders.id),
      )
      .leftJoin(stocks, eq(purchase_order_lines.stock_id, stocks.id))
      .where(
        and(
          gte(purchase_orders.invoice_date, fromDate),
          lte(purchase_orders.invoice_date, toDate),
        ),
      )
      .groupBy(stocks.id, stocks.name, stocks.unit)
      .orderBy(desc(sql`COALESCE(SUM(${purchase_order_lines.total_price}), 0)`))
      .limit(limit);
  },

  async getSalesReturnsOverview(
    fromDate: Date,
    toDate: Date,
  ): Promise<ReturnSummaryMetrics> {
    const [row] = await db
      .select({
        returnCount:
          sql<number>`COUNT(DISTINCT ${sales_returns.id})`.mapWith(Number),
        invoiceCount:
          sql<number>`COUNT(DISTINCT ${sales_returns.sales_order_id})`.mapWith(
            Number,
          ),
        qtyReturned:
          sql<number>`COALESCE(SUM(${sales_return_lines.qty}), 0)`.mapWith(
            Number,
          ),
        returnValue:
          sql<number>`COALESCE(SUM(${sales_return_lines.total_price}), 0)`.mapWith(
            Number,
          ),
      })
      .from(sales_return_lines)
      .innerJoin(
        sales_returns,
        eq(sales_return_lines.sales_return_id, sales_returns.id),
      )
      .innerJoin(sales_orders, eq(sales_returns.sales_order_id, sales_orders.id))
      .where(salesReturnDateFilter(fromDate, toDate));

    return (
      row ?? { returnCount: 0, invoiceCount: 0, qtyReturned: 0, returnValue: 0 }
    );
  },

  getSalesReturnsByClient(
    fromDate: Date,
    toDate: Date,
    limit: number,
  ): Promise<ReturnsByClientRow[]> {
    return db
      .select({
        clientName: clients.name,
        clientCity: clients.city,
        returnCount:
          sql<number>`COUNT(DISTINCT ${sales_returns.id})`.mapWith(Number),
        qtyReturned:
          sql<number>`COALESCE(SUM(${sales_return_lines.qty}), 0)`.mapWith(
            Number,
          ),
        returnValue:
          sql<number>`COALESCE(SUM(${sales_return_lines.total_price}), 0)`.mapWith(
            Number,
          ),
      })
      .from(sales_return_lines)
      .innerJoin(
        sales_returns,
        eq(sales_return_lines.sales_return_id, sales_returns.id),
      )
      .innerJoin(sales_orders, eq(sales_returns.sales_order_id, sales_orders.id))
      .innerJoin(clients, eq(sales_returns.client_id, clients.id))
      .where(salesReturnDateFilter(fromDate, toDate))
      .groupBy(clients.id, clients.name, clients.city)
      .orderBy(
        desc(sql`COALESCE(SUM(${sales_return_lines.total_price}), 0)`),
      )
      .limit(limit);
  },

  getSalesReturnsByStock(
    fromDate: Date,
    toDate: Date,
    limit: number,
  ): Promise<ReturnsByStockRow[]> {
    return db
      .select({
        stockName: sql<string>`COALESCE(${stocks.name}, 'Tanpa barang')`,
        unit: stocks.unit,
        qtyReturned:
          sql<number>`COALESCE(SUM(${sales_return_lines.qty}), 0)`.mapWith(
            Number,
          ),
        returnValue:
          sql<number>`COALESCE(SUM(${sales_return_lines.total_price}), 0)`.mapWith(
            Number,
          ),
      })
      .from(sales_return_lines)
      .innerJoin(
        sales_returns,
        eq(sales_return_lines.sales_return_id, sales_returns.id),
      )
      .innerJoin(
        sales_order_lines,
        eq(sales_return_lines.sales_order_line_id, sales_order_lines.id),
      )
      .innerJoin(sales_orders, eq(sales_returns.sales_order_id, sales_orders.id))
      .leftJoin(stocks, eq(sales_order_lines.stock_id, stocks.id))
      .where(salesReturnDateFilter(fromDate, toDate))
      .groupBy(stocks.id, stocks.name, stocks.unit)
      .orderBy(
        desc(sql`COALESCE(SUM(${sales_return_lines.total_price}), 0)`),
      )
      .limit(limit);
  },

  async getPurchaseReturnsOverview(
    fromDate: Date,
    toDate: Date,
  ): Promise<ReturnSummaryMetrics> {
    const [row] = await db
      .select({
        returnCount:
          sql<number>`COUNT(DISTINCT ${purchase_returns.id})`.mapWith(Number),
        invoiceCount:
          sql<number>`COUNT(DISTINCT ${purchase_returns.purchase_order_id})`.mapWith(
            Number,
          ),
        qtyReturned:
          sql<number>`COALESCE(SUM(${purchase_return_lines.qty}), 0)`.mapWith(
            Number,
          ),
        returnValue:
          sql<number>`COALESCE(SUM(${purchase_return_lines.total_price}), 0)`.mapWith(
            Number,
          ),
      })
      .from(purchase_return_lines)
      .innerJoin(
        purchase_returns,
        eq(purchase_return_lines.purchase_return_id, purchase_returns.id),
      )
      .innerJoin(
        purchase_orders,
        eq(purchase_returns.purchase_order_id, purchase_orders.id),
      )
      .where(purchaseReturnDateFilter(fromDate, toDate));

    return (
      row ?? { returnCount: 0, invoiceCount: 0, qtyReturned: 0, returnValue: 0 }
    );
  },

  getPurchaseReturnsByClient(
    fromDate: Date,
    toDate: Date,
    limit: number,
  ): Promise<ReturnsByClientRow[]> {
    return db
      .select({
        clientName: clients.name,
        clientCity: clients.city,
        returnCount:
          sql<number>`COUNT(DISTINCT ${purchase_returns.id})`.mapWith(Number),
        qtyReturned:
          sql<number>`COALESCE(SUM(${purchase_return_lines.qty}), 0)`.mapWith(
            Number,
          ),
        returnValue:
          sql<number>`COALESCE(SUM(${purchase_return_lines.total_price}), 0)`.mapWith(
            Number,
          ),
      })
      .from(purchase_return_lines)
      .innerJoin(
        purchase_returns,
        eq(purchase_return_lines.purchase_return_id, purchase_returns.id),
      )
      .innerJoin(
        purchase_orders,
        eq(purchase_returns.purchase_order_id, purchase_orders.id),
      )
      .innerJoin(clients, eq(purchase_returns.client_id, clients.id))
      .where(purchaseReturnDateFilter(fromDate, toDate))
      .groupBy(clients.id, clients.name, clients.city)
      .orderBy(
        desc(sql`COALESCE(SUM(${purchase_return_lines.total_price}), 0)`),
      )
      .limit(limit);
  },

  getPurchaseReturnsByStock(
    fromDate: Date,
    toDate: Date,
    limit: number,
  ): Promise<ReturnsByStockRow[]> {
    return db
      .select({
        stockName: sql<string>`COALESCE(${stocks.name}, 'Tanpa barang')`,
        unit: stocks.unit,
        qtyReturned:
          sql<number>`COALESCE(SUM(${purchase_return_lines.qty}), 0)`.mapWith(
            Number,
          ),
        returnValue:
          sql<number>`COALESCE(SUM(${purchase_return_lines.total_price}), 0)`.mapWith(
            Number,
          ),
      })
      .from(purchase_return_lines)
      .innerJoin(
        purchase_returns,
        eq(purchase_return_lines.purchase_return_id, purchase_returns.id),
      )
      .innerJoin(
        purchase_order_lines,
        eq(purchase_return_lines.purchase_order_line_id, purchase_order_lines.id),
      )
      .innerJoin(
        purchase_orders,
        eq(purchase_returns.purchase_order_id, purchase_orders.id),
      )
      .leftJoin(stocks, eq(purchase_order_lines.stock_id, stocks.id))
      .where(purchaseReturnDateFilter(fromDate, toDate))
      .groupBy(stocks.id, stocks.name, stocks.unit)
      .orderBy(
        desc(sql`COALESCE(SUM(${purchase_return_lines.total_price}), 0)`),
      )
      .limit(limit);
  },

  findClientSummariesByName(
    query: string,
    city: string | undefined,
    limit: number,
  ): Promise<ClientSummaryMatch[]> {
    const conditions: SQL[] = [ilike(clients.name, namePattern(query))];
    if (city?.trim()) {
      conditions.push(ilike(clients.city, namePattern(city)));
    }

    return db
      .select({
        id: clients.id,
        name: clients.name,
        city: clients.city,
        initialReceivableBalance: clients.initial_receivable_balance,
        endingReceivableBalance: clients.ending_receivable_balance,
        initialPayableBalance: clients.initial_payable_balance,
        endingPayableBalance: clients.ending_payable_balance,
      })
      .from(clients)
      .where(and(...conditions))
      .orderBy(asc(clients.name), asc(clients.city))
      .limit(limit);
  },
};
