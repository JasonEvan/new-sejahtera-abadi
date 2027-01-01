import { AppError } from "@/lib/errors";

export const ANALYST_TOOL_PERMISSIONS = {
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
  const required = ANALYST_TOOL_PERMISSIONS[toolName];
  if (typeof required === "string") {
    return hasPermission(permissions, required);
  }
  return required.anyOf.some((permission) =>
    hasPermission(permissions, permission),
  );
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
  const required = ANALYST_TOOL_PERMISSIONS[toolName];
  if (typeof required === "string") {
    if (!hasPermission(permissions, required)) {
      throw new AppError(
        `Akses ditolak: Anda tidak memiliki izin ${required} untuk mengakses data ini.`,
        403,
      );
    }
    return;
  }

  if (
    required.anyOf.some((permission) => hasPermission(permissions, permission))
  ) {
    return;
  }
  throw new AppError(
    `Akses ditolak: Anda tidak memiliki izin salah satu dari ${required.anyOf.join(", ")} untuk mengakses data ini.`,
    403,
  );
}
