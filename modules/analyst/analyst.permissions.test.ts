import { AppError } from "@/lib/errors";
import {
  ANALYST_TOOL_PERMISSIONS,
  assertAnalystToolPermission,
  canUseAnalystTool,
  getAllowedAnalystToolNames,
} from "./analyst.permissions";

describe("analyst permissions", () => {
  it("maps each tool to an existing module permission", () => {
    expect(ANALYST_TOOL_PERMISSIONS).toEqual({
      get_report: { anyOf: ["sales.view", "purchase.view"] },
      query_transactions: { anyOf: ["sales.view", "purchase.view"] },
      get_profit_report: "profit-loss.view",
      get_receivables: "sales.payment.view",
      get_payables: "purchase.payment.view",
      get_stock_levels: "stock.view",
      get_inventory_ledger: "inventory-ledger.view",
      get_asset_value: "asset-value.view",
      get_sales_returns_report: "sales.return.view",
      get_purchase_returns_report: "purchase.return.view",
      get_client_summary: "client.view",
    });
  });

  it("returns only tools allowed by the session permissions", () => {
    expect(getAllowedAnalystToolNames(["sales.view", "stock.view"])).toEqual([
      "get_report",
      "query_transactions",
      "get_stock_levels",
    ]);
    expect(getAllowedAnalystToolNames([])).toEqual([]);
    expect(getAllowedAnalystToolNames(undefined)).toEqual([]);
  });

  it("allows purchase, returns, and client tools with their own permissions", () => {
    expect(
      getAllowedAnalystToolNames([
        "purchase.view",
        "sales.return.view",
        "purchase.return.view",
        "client.view",
      ]),
    ).toEqual([
      "get_report",
      "query_transactions",
      "get_sales_returns_report",
      "get_purchase_returns_report",
      "get_client_summary",
    ]);
  });

  it("exposes get_report when either sales or purchase view is available", () => {
    expect(canUseAnalystTool(["sales.view"], "get_report")).toBe(true);
    expect(canUseAnalystTool(["purchase.view"], "get_report")).toBe(true);
    expect(canUseAnalystTool(["profit-loss.view"], "get_report")).toBe(false);
    expect(canUseAnalystTool([], "get_report")).toBe(false);
  });

  it("does not allow cross-module access through a different permission", () => {
    expect(canUseAnalystTool(["profit-loss.view"], "get_report")).toBe(false);
    expect(canUseAnalystTool(["profit-loss.view"], "get_profit_report")).toBe(
      true,
    );
  });

  it("throws a 403 AppError when the tool permission is missing", () => {
    expect(() =>
      assertAnalystToolPermission(["sales.view"], "get_report"),
    ).not.toThrow();

    try {
      assertAnalystToolPermission(["profit-loss.view"], "get_report");
      throw new Error("expected assertion to fail");
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      expect((error as AppError).statusCode).toBe(403);
      expect((error as AppError).message).toContain("sales.view");
      expect((error as AppError).message).toContain("purchase.view");
    }

    try {
      assertAnalystToolPermission([], "get_receivables");
      throw new Error("expected assertion to fail");
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      expect((error as AppError).statusCode).toBe(403);
      expect((error as AppError).message).toContain("sales.payment.view");
    }
  });
});
