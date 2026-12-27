import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";
import { AppError } from "@/lib/errors";
import {
  clampLimit,
  isValidIsoDate,
  normalizeDisplayDate,
  reportInputSchema,
  resolveDateRange,
} from "./analyst.validation";

dayjs.extend(utc);
dayjs.extend(timezone);

describe("analyst validation", () => {
  it("validates real calendar dates only", () => {
    expect(isValidIsoDate("2024-02-29")).toBe(true);
    expect(isValidIsoDate("2025-02-29")).toBe(false);
    expect(isValidIsoDate("2026-13-01")).toBe(false);
    expect(isValidIsoDate("01/12/2026")).toBe(false);
  });

  it("defaults to current month-to-date in the company timezone", () => {
    const period = resolveDateRange(
      {},
      "Asia/Jakarta",
      dayjs("2026-12-27T10:00:00Z"),
    );

    expect(period).toMatchObject({
      from: "2026-12-01",
      to: "2026-12-27",
      timezone: "Asia/Jakarta",
      days: 27,
    });
    expect(period.fromDate.toISOString()).toBe("2026-11-30T17:00:00.000Z");
    expect(period.toDate.toISOString()).toBe("2026-12-27T16:59:59.999Z");
  });

  it("uses the company timezone when the UTC date is already the next day", () => {
    const period = resolveDateRange(
      {},
      "Asia/Jakarta",
      dayjs("2026-12-31T18:00:00Z"),
    );

    expect(period.from).toBe("2027-01-01");
    expect(period.to).toBe("2027-01-01");
  });

  it("resolves explicit ranges with inclusive day boundaries", () => {
    const period = resolveDateRange(
      { from: "2026-04-01", to: "2026-04-30" },
      "Asia/Jakarta",
      dayjs("2026-12-27T10:00:00Z"),
    );

    expect(period.days).toBe(30);
    expect(period.fromDate.toISOString()).toBe("2026-03-31T17:00:00.000Z");
    expect(period.toDate.toISOString()).toBe("2026-04-30T16:59:59.999Z");
  });

  it("allows 366 days and rejects longer, inverted, or invalid ranges", () => {
    expect(
      resolveDateRange({ from: "2024-01-01", to: "2024-12-31" }).days,
    ).toBe(366);

    expect(() =>
      resolveDateRange({ from: "2025-01-01", to: "2026-01-02" }),
    ).toThrow(AppError);
    expect(() =>
      resolveDateRange({ from: "2026-05-02", to: "2026-05-01" }),
    ).toThrow(AppError);
    expect(() =>
      resolveDateRange({ from: "2026-02-30", to: "2026-03-01" }),
    ).toThrow(AppError);
  });

  it("normalizes display dates from DD/MM/YYYY to YYYY-MM-DD", () => {
    expect(normalizeDisplayDate("05/12/2026")).toBe("2026-12-05");
    expect(normalizeDisplayDate("2026-12-05")).toBe("2026-12-05");
    expect(normalizeDisplayDate(null)).toBeNull();
  });

  it("clamps limits and applies schema defaults", () => {
    expect(clampLimit(undefined, 20, 50)).toBe(20);
    expect(clampLimit(0, 20, 50)).toBe(1);
    expect(clampLimit(999, 20, 50)).toBe(50);

    const baseReportInput = {
      from: "2026-05-01",
      to: "2026-05-31",
      dataset: "sales",
      groupBy: "client",
      sortBy: "default",
      limit: 20,
    };
    expect(reportInputSchema.parse(baseReportInput)).toEqual(baseReportInput);
    expect(
      reportInputSchema.parse({
        ...baseReportInput,
        dataset: "sales_purchase",
        groupBy: "stock",
        sortBy: "transactionCount",
      }),
    ).toMatchObject({
      dataset: "sales_purchase",
      groupBy: "stock",
      sortBy: "transactionCount",
    });
    expect(() =>
      reportInputSchema.parse({
        dataset: "sales",
        groupBy: "client",
      }),
    ).toThrow();
    expect(() =>
      reportInputSchema.parse({ ...baseReportInput, limit: 51 }),
    ).toThrow();
    expect(() =>
      reportInputSchema.parse({ ...baseReportInput, dataset: "unknown" }),
    ).toThrow();
    expect(() =>
      reportInputSchema.parse({ ...baseReportInput, groupBy: "unknown" }),
    ).toThrow();
    expect(() =>
      reportInputSchema.parse({ ...baseReportInput, sortBy: "unknown" }),
    ).toThrow();
  });
});
