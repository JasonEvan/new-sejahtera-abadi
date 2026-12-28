import { AppError } from "@/lib/errors";
import { companyRepository } from "../company/company.repository";
import { cashRepository } from "./cash.repository";
import { cashService } from "./cash.service";

jest.mock("./cash.repository", () => ({
  cashRepository: {
    getEntries: jest.fn(),
    getById: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    getEntriesBetween: jest.fn(),
    getBalanceBefore: jest.fn(),
    getTotalBalance: jest.fn(),
  },
}));

jest.mock("../company/company.repository", () => ({
  companyRepository: {
    getSettings: jest.fn(),
  },
}));

const mockedCashRepo = cashRepository as jest.Mocked<typeof cashRepository>;
const mockedCompanyRepo = companyRepository as jest.Mocked<
  typeof companyRepository
>;

const settingDefaults = {
  id: 1,
  name: "Sejahtera Abadi",
  address: "",
  timezone: "Asia/Jakarta",
  opening_balance: 1000,
};

describe("cash.service", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedCompanyRepo.getSettings.mockResolvedValue(settingDefaults);
  });

  it("getCashReport computes saldo awal, running balance, and totals", async () => {
    mockedCashRepo.getBalanceBefore.mockResolvedValueOnce(500);
    mockedCashRepo.getEntriesBetween.mockResolvedValueOnce([
      {
        id: 1,
        entry_date: new Date("2026-12-27T17:00:00.000Z"),
        type: "in",
        description: "Penjualan tunai",
        amount: 2000,
        created_by: 1,
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: 2,
        entry_date: new Date("2026-12-28T03:00:00.000Z"),
        type: "out",
        description: "Air",
        amount: 300,
        created_by: 1,
        created_at: new Date(),
        updated_at: new Date(),
      },
    ]);

    const report = await cashService.getCashReport("2026-12-28", "2026-12-28");

    expect(mockedCashRepo.getBalanceBefore).toHaveBeenCalledWith(
      new Date("2026-12-27T17:00:00.000Z"),
    );
    expect(mockedCashRepo.getEntriesBetween).toHaveBeenCalledWith(
      new Date("2026-12-27T17:00:00.000Z"),
      new Date("2026-12-28T17:00:00.000Z"),
    );
    expect(report).toEqual({
      start_date: "2026-12-28",
      end_date: "2026-12-28",
      opening_balance: 1000,
      saldo_awal: 1500,
      total_in: 2000,
      total_out: 300,
      saldo_akhir: 3200,
      rows: [
        {
          id: 1,
          entry_date: "2026-12-28",
          description: "Penjualan tunai",
          type: "in",
          amount: 2000,
          balance: 3500,
        },
        {
          id: 2,
          entry_date: "2026-12-28",
          description: "Air",
          type: "out",
          amount: 300,
          balance: 3200,
        },
      ],
    });
  });

  it("getCashReport rejects an end date before the start date", async () => {
    await expect(
      cashService.getCashReport("2026-12-28", "2026-12-27"),
    ).rejects.toMatchObject({
      message: "Tanggal akhir tidak boleh sebelum tanggal awal",
      statusCode: 400,
    });
    expect(mockedCashRepo.getEntriesBetween).not.toHaveBeenCalled();
  });

  it("getCurrentBalance adds opening balance and all ledger mutations", async () => {
    mockedCashRepo.getTotalBalance.mockResolvedValueOnce(-13000);

    await expect(cashService.getCurrentBalance()).resolves.toBe(-12000);
  });

  it("getCashEntries formats stored dates in the company timezone", async () => {
    mockedCashRepo.getEntries.mockResolvedValueOnce([
      {
        id: 5,
        entry_date: new Date("2026-12-27T17:00:00.000Z"),
        type: "out",
        description: "Ongkos kirim",
        amount: 25000,
        created_by: 2,
        created_at: new Date(),
        updated_at: new Date(),
      },
    ]);

    await expect(cashService.getCashEntries()).resolves.toEqual([
      {
        id: 5,
        entry_date: "2026-12-28",
        type: "out",
        description: "Ongkos kirim",
        amount: 25000,
        created_by: 2,
      },
    ]);
  });

  it("createCashEntry stores the local start of day and creator id", async () => {
    mockedCashRepo.create.mockResolvedValueOnce({ id: 9 } as never);

    await cashService.createCashEntry(
      {
        entry_date: "2026-12-28",
        type: "out",
        description: "Air",
        amount: 15000,
      },
      7,
    );

    expect(mockedCashRepo.create).toHaveBeenCalledWith({
      entry_date: new Date("2026-12-27T17:00:00.000Z"),
      type: "out",
      description: "Air",
      amount: 15000,
      created_by: 7,
    });
  });

  it("updateCashEntry rejects a missing entry", async () => {
    mockedCashRepo.getById.mockResolvedValueOnce(undefined as never);

    await expect(
      cashService.updateCashEntry(99, {
        entry_date: "2026-12-28",
        type: "in",
        description: "",
        amount: 1000,
      }),
    ).rejects.toBeInstanceOf(AppError);

    expect(mockedCashRepo.update).not.toHaveBeenCalled();
  });

  it("deleteCashEntry rejects a missing entry", async () => {
    mockedCashRepo.getById.mockResolvedValueOnce(undefined as never);

    await expect(cashService.deleteCashEntry(99)).rejects.toMatchObject({
      message: "Transaksi kas tidak ditemukan",
      statusCode: 404,
    });
    expect(mockedCashRepo.delete).not.toHaveBeenCalled();
  });
});
