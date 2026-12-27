import { readAnalystContext } from "./analyst.context";
import { buildAnalystInstructions } from "./analyst.prompt";

const requestContextValues: Record<string, unknown> = {
  permissions: ["sales.view", 42, "stock.view"],
  timezone: "Asia/Makassar",
};

const requestContext = {
  get: (key: string) => requestContextValues[key],
};

describe("analyst context and prompt", () => {
  it("reads permissions and timezone from request context with safe defaults", () => {
    expect(readAnalystContext(requestContext)).toEqual({
      permissions: ["sales.view", "stock.view"],
      timezone: "Asia/Makassar",
    });

    expect(readAnalystContext(undefined)).toEqual({
      permissions: [],
      timezone: "Asia/Jakarta",
    });
    expect(
      readAnalystContext({ get: () => ({ not: "an array" }) }),
    ).toEqual({
      permissions: [],
      timezone: "Asia/Jakarta",
    });
  });

  it("builds instructions with current date, timezone, and read-only guardrails", () => {
    const instructions = buildAnalystInstructions({
      timezone: "Asia/Jakarta",
      today: "2026-12-27",
    });

    expect(instructions).toContain("Current date: 2026-12-27");
    expect(instructions).toContain("Company timezone: Asia/Jakarta");
    expect(instructions).toContain("read-only");
    expect(instructions).toContain("Always call the provided tools");
    expect(instructions).toContain("Never invent business numbers");
    expect(instructions).toContain("sales_purchase");
  });

  it("lists only report datasets allowed by session permissions", () => {
    const instructions = buildAnalystInstructions({
      timezone: "Asia/Jakarta",
      today: "2026-12-27",
      permissions: ["sales.view"],
    });

    expect(instructions).toMatch(
      /Available get_report datasets for this session:\s+sales\./,
    );
    expect(instructions).not.toMatch(
      /Available get_report datasets for this session:\s+sales,\s+purchase/,
    );
  });
});
