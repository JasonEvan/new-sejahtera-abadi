import { AppError } from "@/lib/errors";

export const ANALYST_TOOL_PERMISSIONS = {
  get_business_overview: "sales.view",
  get_sales_report: "sales.view",
  get_profit_report: "profit-loss.view",
  get_receivables: "sales.payment.view",
  get_payables: "purchase.payment.view",
  get_stock_levels: "stock.view",
  get_inventory_ledger: "inventory-ledger.view",
  get_asset_value: "asset-value.view",
  get_purchase_report: "purchase.view",
  get_sales_returns_report: "sales.return.view",
  get_purchase_returns_report: "purchase.return.view",
  get_client_summary: "client.view",
} as const;

export type AnalystToolName = keyof typeof ANALYST_TOOL_PERMISSIONS;

export function hasPermission(
  permissions: string[] | null | undefined,
  requiredPermission: string,
): boolean {
  return Boolean(permissions?.includes(requiredPermission));
}

export function canUseAnalystTool(
  permissions: string[] | null | undefined,
  toolName: AnalystToolName,
): boolean {
  return hasPermission(permissions, ANALYST_TOOL_PERMISSIONS[toolName]);
}

export function getAllowedAnalystToolNames(
  permissions: string[] | null | undefined,
): AnalystToolName[] {
  return (Object.keys(ANALYST_TOOL_PERMISSIONS) as AnalystToolName[]).filter(
    (toolName) => canUseAnalystTool(permissions, toolName),
  );
}

export function assertAnalystToolPermission(
  permissions: string[] | null | undefined,
  toolName: AnalystToolName,
): void {
  const requiredPermission = ANALYST_TOOL_PERMISSIONS[toolName];
  if (!hasPermission(permissions, requiredPermission)) {
    throw new AppError(
      `Akses ditolak: Anda tidak memiliki izin ${requiredPermission} untuk mengakses data ini.`,
      403,
    );
  }
}
