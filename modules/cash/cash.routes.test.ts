import { GET as getCashEntries, POST as postCashEntry } from "@/app/api/cash/route";
import {
  DELETE as deleteCashEntry,
  PUT as putCashEntry,
} from "@/app/api/cash/[id]/route";
import { GET as getCashReport } from "@/app/api/reports/cash/route";
import { getSession } from "@/lib/auth";
import { NextRequest } from "next/server";
import { cashService } from "./cash.service";

jest.mock("@/lib/auth", () => ({ getSession: jest.fn() }));
jest.mock("./cash.service", () => ({
  cashService: {
    getCashEntries: jest.fn(() => []),
    getCurrentBalance: jest.fn(() => 0),
    createCashEntry: jest.fn(),
    updateCashEntry: jest.fn(),
    deleteCashEntry: jest.fn(),
    getCashReport: jest.fn(() => ({})),
  },
}));

const cashIdContext = { params: Promise.resolve({ id: "7" }) };
const cashUrl = "http://localhost/api/cash";
const validEntry = {
  entry_date: "2026-12-28",
  type: "out",
  description: "Air",
  amount: 15000,
};

it.each([
  {
    name: "GET cash entries",
    permission: "cash.view",
    otherPermission: "cash.create",
    handler: () => getCashEntries(new NextRequest(cashUrl), undefined),
    service: cashService.getCashEntries,
    args: [],
  },
  {
    successStatus: 201,
    name: "POST cash entry",
    permission: "cash.create",
    otherPermission: "cash.view",
    handler: (valid: boolean) =>
      postCashEntry(
        new NextRequest(cashUrl, {
          method: "POST",
          body: valid ? JSON.stringify(validEntry) : "not JSON",
        }),
        undefined,
      ),
    service: cashService.createCashEntry,
    args: [{ ...validEntry }, 1],
  },
  {
    name: "PUT cash entry",
    permission: "cash.update",
    otherPermission: "cash.view",
    handler: (valid: boolean) =>
      putCashEntry(
        new NextRequest(`${cashUrl}/7`, {
          method: "PUT",
          body: valid ? JSON.stringify(validEntry) : "not JSON",
        }),
        cashIdContext,
      ),
    service: cashService.updateCashEntry,
    args: [7, { ...validEntry }],
  },
  {
    name: "DELETE cash entry",
    permission: "cash.delete",
    otherPermission: "cash.view",
    handler: () =>
      deleteCashEntry(
        new NextRequest(`${cashUrl}/7`, { method: "DELETE" }),
        cashIdContext,
      ),
    service: cashService.deleteCashEntry,
    args: [7],
  },
  {
    name: "GET cash report",
    permission: "cash.view",
    otherPermission: "cash.create",
    handler: () =>
      getCashReport(
        new NextRequest(
          "http://localhost/api/reports/cash?start_date=2026-12-28&end_date=2026-12-28",
        ),
        undefined,
      ),
    service: cashService.getCashReport,
    args: ["2026-12-28", "2026-12-28"],
  },
])("$name checks current permissions before inputs and services", async ({
  permission,
  otherPermission,
  handler,
  service,
  args,
  successStatus = 200,
}) => {
  const session = getSession as jest.Mock;
  session
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce({ permissions: [permission], id: 1 })
    .mockResolvedValueOnce({ permissions: [otherPermission], id: 1 });

  const anonymous = await handler(false);
  expect(anonymous.status).toBe(403);
  await expect(anonymous.json()).resolves.toEqual({ message: "Forbidden" });
  expect(service).not.toHaveBeenCalled();

  expect((await handler(true)).status).toBe(successStatus);
  expect(service).toHaveBeenCalledWith(...args);

  const revoked = await handler(false);
  expect(revoked.status).toBe(403);
  await expect(revoked.json()).resolves.toEqual({ message: "Forbidden" });
  expect(service).toHaveBeenCalledTimes(1);
  expect(session).toHaveBeenCalledTimes(3);
});
