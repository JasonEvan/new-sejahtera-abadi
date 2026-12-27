export const DEFAULT_ANALYST_TIMEZONE = "Asia/Jakarta";

export type AnalystRequestContext = {
  "user-id": number;
  permissions: string[];
  timezone: string;
};

export type AnalystToolContext = {
  permissions: string[];
  timezone: string;
};

export function readAnalystContext(requestContext: unknown): AnalystToolContext {
  const reader = requestContext as
    | { get?: (key: string) => unknown }
    | undefined;

  const rawPermissions =
    typeof reader?.get === "function" ? reader.get("permissions") : undefined;
  const rawTimezone =
    typeof reader?.get === "function" ? reader.get("timezone") : undefined;

  return {
    permissions: Array.isArray(rawPermissions)
      ? rawPermissions.filter(
          (permission): permission is string => typeof permission === "string",
        )
      : [],
    timezone:
      typeof rawTimezone === "string" && rawTimezone.trim()
        ? rawTimezone
        : DEFAULT_ANALYST_TIMEZONE,
  };
}
