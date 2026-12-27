import { AppError } from "@/lib/errors";
import {
  assertReportDatasetPermission,
  getAccessibleReportDatasets,
  getReportSpec,
} from "./analyst.semantic";

describe("analyst semantic report registry", () => {
  it("defines supported dataset and groupBy combinations only", () => {
    expect(getReportSpec("sales", "summary")).toBeDefined();
    expect(getReportSpec("sales", "client")).toBeDefined();
    expect(getReportSpec("sales", "stock")).toBeDefined();
    expect(getReportSpec("sales", "salesperson")).toBeDefined();
    expect(getReportSpec("purchase", "summary")).toBeDefined();
    expect(getReportSpec("purchase", "client")).toBeDefined();
    expect(getReportSpec("purchase", "stock")).toBeDefined();
    expect(getReportSpec("sales_purchase", "stock")).toBeDefined();

    expect(getReportSpec("purchase", "salesperson")).toBeUndefined();
    expect(getReportSpec("sales_purchase", "summary")).toBeUndefined();
    expect(getReportSpec("sales_purchase", "client")).toBeUndefined();
  });

  it("exposes default and allowed sort metrics for each row report", () => {
    expect(getReportSpec("sales", "client")).toMatchObject({
      kind: "rows",
      labelKey: "clientName",
      defaultSortBy: "invoicedAmount",
    });
    expect(getReportSpec("purchase", "stock")).toMatchObject({
      kind: "rows",
      labelKey: "stockName",
      defaultSortBy: "amount",
    });
    expect(getReportSpec("sales_purchase", "stock")).toMatchObject({
      kind: "rows",
      labelKey: "stockName",
      defaultSortBy: "transactionCount",
    });
    const combined = getReportSpec("sales_purchase", "stock");
    expect(combined?.sortableBy).toEqual(
      expect.arrayContaining([
        "transactionCount",
        "salesInvoiceCount",
        "purchaseInvoiceCount",
        "salesAmount",
        "purchaseAmount",
      ]),
    );
    expect(getReportSpec("sales", "summary")?.sortableBy).toEqual([]);
  });

  it("derives accessible datasets from permissions", () => {
    expect(getAccessibleReportDatasets(["sales.view"])).toEqual(["sales"]);
    expect(getAccessibleReportDatasets(["purchase.view"])).toEqual([
      "purchase",
    ]);
    expect(
      getAccessibleReportDatasets(["sales.view", "purchase.view"]),
    ).toEqual(["sales", "purchase", "sales_purchase"]);
    expect(getAccessibleReportDatasets([])).toEqual([]);
    expect(getAccessibleReportDatasets(undefined)).toEqual([]);
  });

  it("requires all dataset permissions at execution time", () => {
    expect(() =>
      assertReportDatasetPermission(["sales.view"], "sales"),
    ).not.toThrow();
    expect(() =>
      assertReportDatasetPermission(["purchase.view"], "purchase"),
    ).not.toThrow();
    expect(() =>
      assertReportDatasetPermission(["sales.view"], "sales_purchase"),
    ).toThrow(AppError);
    expect(() =>
      assertReportDatasetPermission(["purchase.view"], "sales_purchase"),
    ).toThrow(AppError);

    try {
      assertReportDatasetPermission([], "sales_purchase");
      throw new Error("expected assertion to fail");
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      expect((error as AppError).statusCode).toBe(403);
      expect((error as AppError).message).toContain("sales.view");
      expect((error as AppError).message).toContain("purchase.view");
    }
  });
});
