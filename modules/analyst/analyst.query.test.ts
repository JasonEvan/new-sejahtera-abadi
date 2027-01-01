import db from "@/lib/drizzle";
import { queryTransactions } from "./analyst.query";

jest.mock("@/lib/drizzle", () => ({ transaction: jest.fn() }));

const session = { permissions: ["sales.view"], timezone: "Asia/Jakarta" };
const history = {
  dataset: "sales", from: null, to: null,
  filters: [{ field: "stockName", op: "eq", value: "Amplas Dico P-100" }],
  groupBy: ["unitPrice"], metrics: ["invoiceCount", "clientCount", "totalQty", "lastDate"],
  sortBy: "unitPrice", direction: "asc", limit: 100, offset: 0,
};

describe("transaction analysis boundaries", () => {
  it.each([
    { dataset: "purchase" },
    { filters: [{ field: "belowCapital", op: "eq", value: "true" }] },
  ])("rejects unauthorized access before querying: %j", async override => {
    await expect(queryTransactions({ ...history, ...override }, session)).rejects.toMatchObject({ statusCode: 403 });
    expect(db.transaction).not.toHaveBeenCalled();
  });

  it.each([
    { from: "2025-01-01" },
    { from: "2026-01-01", to: "2025-12-31" },
    { to: "2026-02-30", from: "2026-02-01" },
    { groupBy: ["phone"] },
    { metrics: ["sum(price)"] },
    { sortBy: "invoiceNumber" },
    { sql: "select 1" },
    { limit: 101 },
    { offset: -1 },
    { filters: [{ field: "qty", op: "gte", value: "0 OR true" }] },
    { filters: [{ field: "inactiveSince", op: "eq", value: "yesterday" }] },
  ])("rejects invalid queries rather than widening them: %j", async override => {
    await expect(queryTransactions({ ...history, ...override }, session)).rejects.toThrow();
    expect(db.transaction).not.toHaveBeenCalled();
  });

  it("does not leak database details to the model", async () => {
    jest.mocked(db.transaction).mockRejectedValueOnce(new Error("Failed query: SELECT sensitive"));
    await expect(queryTransactions(history, session)).rejects.toMatchObject({
      statusCode: 503, message: expect.not.stringContaining("sensitive"),
    });
  });
});
