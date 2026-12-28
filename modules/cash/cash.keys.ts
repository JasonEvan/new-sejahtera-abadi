export const getCashEntriesKey = () => ["cash-entries"] as const;
export const getCashReportKey = (startDate: string, endDate: string) =>
  ["cash-report", startDate, endDate] as const;
export const invalidateCashReportKey = () => ["cash-report"] as const;
export const addCashEntryKey = () => ["add-cash-entry"];
export const editCashEntryKey = () => ["edit-cash-entry"];
