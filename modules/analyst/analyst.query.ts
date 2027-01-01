import { sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import {
  clients, purchase_order_lines, purchase_orders, sales_order_lines,
  sales_orders, salespersons, stocks,
} from "@/drizzle/schema";
import db from "@/lib/drizzle";
import { AppError } from "@/lib/errors";
import type { AnalystToolContext } from "./analyst.context";
import { assertReportDatasetPermission } from "./analyst.semantic";
import { isoDateSchema } from "./analyst.validation";

const dimensions = [
  "stockName", "unit", "clientName", "clientCity", "salespersonName",
  "invoiceNumber", "invoiceDate", "month", "year", "unitPrice", "qty", "lineAmount",
] as const;
const metrics = [
  "lineCount", "invoiceCount", "clientCount", "stockCount", "priceCount",
  "totalQty", "totalAmount", "minPrice", "maxPrice", "avgPrice",
  "firstDate", "lastDate",
] as const;
const textFields = ["stockName", "clientName", "clientCity", "salespersonName", "invoiceNumber", "unit"] as const;
const numberFields = ["unitPrice", "qty", "lineAmount"] as const;

export const transactionQuerySchema = z.strictObject({
  dataset: z.enum(["sales", "purchase"]),
  from: isoDateSchema.nullable(),
  to: isoDateSchema.nullable(),
  filters: z.array(z.strictObject({
    field: z.enum([...textFields, ...numberFields, "withStock", "inactiveSince", "belowCapital"]),
    op: z.enum(["eq", "contains", "lt", "lte", "gt", "gte"]),
    value: z.string().trim().min(1).max(100),
  })).max(10).describe("AND filters. Text: eq (exact, case-insensitive) or contains. Numeric: eq/lt/lte/gt/gte, plain integer string. Special eq filters: withStock = exact other item on same invoice; inactiveSince = YYYY-MM-DD (client has no invoices since date); belowCapital = 'true' (sales + stock.view only, current Modal)."),
  groupBy: z.array(z.enum(dimensions)).max(8).describe("Distinct combinations; [] with metrics for totals, both arrays [] for invoice line details. month includes year. salespersonName sales only."),
  metrics: z.array(z.enum(metrics)).max(metrics.length).describe("Counts except lineCount are distinct. avgPrice is per line, not weighted. Prices are actual invoice line prices."),
  sortBy: z.enum(["default", ...dimensions, ...metrics]).describe("A selected output or default (latest first for details)."),
  direction: z.enum(["asc", "desc"]),
  limit: z.number().int().min(1).max(100),
  offset: z.number().int().min(0).max(10000),
});

type Query = z.infer<typeof transactionQuerySchema>;
type Dimension = typeof dimensions[number];
type Metric = typeof metrics[number];
const operators = { eq: sql`=`, lt: sql`<`, lte: sql`<=`, gt: sql`>`, gte: sql`>=` };

function invalid(message: string): never {
  throw new AppError(message, 400);
}

function compile(query: Query, { permissions, timezone }: AnalystToolContext) {
  const { dataset, filters, from, to, sortBy, direction, limit, offset } = query;
  assertReportDatasetPermission(permissions, dataset);
  if ((from === null) !== (to === null) || (from && to && from > to)) {
    invalid("Isi kedua tanggal secara berurutan atau keduanya null untuk seluruh riwayat.");
  }
  const sales = dataset === "sales";
  const orders = sales ? sales_orders : purchase_orders;
  const lines = sales ? sales_order_lines : purchase_order_lines;
  const orderId = sales ? sales_order_lines.sales_order_id : purchase_order_lines.purchase_order_id;
  const localDate = sql`timezone(${timezone}, o.invoice_date)`;
  const fields: Record<Dimension | Metric, SQL> = {
    stockName: sql`s.name`, unit: sql`s.unit`, clientName: sql`c.name`, clientCity: sql`c.city`,
    salespersonName: sql`sp.name`, invoiceNumber: sql`o.invoice_number`,
    invoiceDate: sql`to_char(${localDate}, 'YYYY-MM-DD')`,
    month: sql`to_char(${localDate}, 'YYYY-MM')`, year: sql`to_char(${localDate}, 'YYYY')`,
    unitPrice: sql`l.price`, qty: sql`l.qty`, lineAmount: sql`l.total_price`,
    lineCount: sql`count(*)`, invoiceCount: sql`count(distinct o.id)`,
    clientCount: sql`count(distinct c.id)`, stockCount: sql`count(distinct s.id)`,
    priceCount: sql`count(distinct l.price)`, totalQty: sql`sum(l.qty)`,
    totalAmount: sql`sum(l.total_price)`, minPrice: sql`min(l.price)`,
    maxPrice: sql`max(l.price)`, avgPrice: sql`avg(l.price)`,
    firstDate: sql`to_char(min(${localDate}), 'YYYY-MM-DD')`,
    lastDate: sql`to_char(max(${localDate}), 'YYYY-MM-DD')`,
  };
  const groups = new Set(query.groupBy);
  const selectedMetrics = new Set(query.metrics);
  const details = !groups.size && !selectedMetrics.size;
  const predicates: SQL[] = [];
  if (from && to) {
    predicates.push(sql`o.invoice_date >= (${from}::date::timestamp at time zone ${timezone})`,
      sql`o.invoice_date < ((${to}::date + 1)::timestamp at time zone ${timezone})`);
  }
  for (const { field, op, value } of filters) {
    if (field === "withStock") {
      if (op !== "eq") invalid("withStock hanya menerima eq.");
      predicates.push(sql`exists (select 1 from ${lines} other_line
        join ${stocks} other_stock on other_stock.id = other_line.stock_id
        where other_line.${sql.identifier(orderId.name)} = o.id
        and other_line.stock_id <> l.stock_id and lower(other_stock.name) = lower(${value}))`);
    } else if (field === "inactiveSince") {
      if (op !== "eq" || !isoDateSchema.safeParse(value).success) invalid("inactiveSince memerlukan eq YYYY-MM-DD.");
      predicates.push(sql`not exists (select 1 from ${orders} recent where recent.client_id = o.client_id
        and recent.invoice_date >= (${value}::date::timestamp at time zone ${timezone}))`);
    } else if (field === "belowCapital") {
      if (!sales || op !== "eq" || value !== "true") invalid("belowCapital hanya untuk penjualan, eq true.");
      if (!permissions.includes("stock.view")) throw new AppError("Perlu izin stock.view untuk data modal.", 403);
      predicates.push(sql`l.price < s.capital_cost`);
    } else if (field === "qty" || field === "unitPrice" || field === "lineAmount") {
      if (op === "contains" || !/^-?\d{1,10}$/.test(value)) invalid("Gunakan perbandingan bilangan bulat.");
      predicates.push(sql`${fields[field]} ${operators[op]} ${value}::bigint`);
    } else {
      if (op === "eq") predicates.push(sql`lower(${fields[field]}) = lower(${value})`);
      else if (op === "contains") predicates.push(sql`strpos(lower(${fields[field]}), lower(${value})) > 0`);
      else invalid("Filter teks hanya menerima eq atau contains.");
      // Do not merge multiple products or clients into one apparent match.
      if (!details && (field === "stockName" || field === "clientName")) groups.add(field);
    }
  }
  if (groups.has("clientName")) groups.add("clientCity");
  const detailFields: Dimension[] = ["invoiceDate", "invoiceNumber", "clientName", "clientCity", "stockName", "unit", "unitPrice", "qty", "lineAmount"];
  if (sales) detailFields.push("salespersonName");
  const output = details ? detailFields : [...groups, ...selectedMetrics];
  const salesperson = output.includes("salespersonName") || filters.some(f => f.field === "salespersonName");
  if (salesperson && !sales) invalid("Salesperson hanya tersedia untuk penjualan.");
  if (sortBy !== "default" && !output.includes(sortBy)) invalid("Pilih sortBy dari kolom hasil.");
  const key = sortBy === "default" ? (details ? "invoiceDate" : query.metrics[0] ?? output[0]) : sortBy;
  const order = sortBy === "default" && details ? "desc" : direction;
  const sort = order === "asc" ? sql`asc` : sql`desc`;
  const comma = sql`, `;
  const tieBreakers = details ? [sql`o.invoice_date ${sort}`, sql`l.id ${sort}`]
    : [...groups].filter(g => g !== key).map(g => sql.identifier(g));
  return sql`select ${sql.join(output.map(k => sql`${fields[k]} as ${sql.identifier(k)}`), comma)}
    from ${lines} l join ${orders} o on o.id = l.${sql.identifier(orderId.name)}
    join ${clients} c on c.id = o.client_id left join ${stocks} s on s.id = l.stock_id
    ${salesperson ? sql`left join ${salespersons} sp on sp.id = l.salesperson_id` : sql``}
    ${predicates.length ? sql`where ${sql.join(predicates, sql` and `)}` : sql``}
    ${groups.size ? sql`group by ${sql.join([...groups].map(g => sql.identifier(g)), comma)}` : sql``}
    order by ${sql.join([sql`${sql.identifier(key)} ${sort} nulls last`, ...tieBreakers], comma)}
    limit ${limit + 1} offset ${offset}`;
}

export async function queryTransactions(input: unknown, context: AnalystToolContext) {
  const query = transactionQuerySchema.parse(input);
  const statement = compile(query, context);
  const rows = await db.transaction(async tx => {
    await tx.execute(sql`set local statement_timeout = '5s'`);
    return tx.execute(statement);
  }, { accessMode: "read only" }).catch(() => {
    // Drizzle errors contain the SQL and parameters; never send them to the model.
    throw new AppError("Analisis transaksi gagal. Persempit periode atau filter.", 503);
  });
  const truncated = rows.length > query.limit;
  if (truncated) rows.pop();
  const next = query.offset + rows.length;
  return {
    dataset: query.dataset, from: query.from, to: query.to, timezone: context.timezone,
    basis: "Harga satuan dan nilai baris nota sebelum diskon faktur, tanpa pengurangan retur. Rata-rata harga per baris, bukan tertimbang. Modal mengacu pada master saat ini.",
    rows, truncated, nextOffset: truncated && next <= 10000 ? next : null,
  };
}
