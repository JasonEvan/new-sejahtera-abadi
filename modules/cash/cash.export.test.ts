import ExcelJS from "exceljs";
import { buildCashReportWorkbook } from "./cash.export";
import { CashReport } from "./cash.types";

const company = {
  name: "Sejahtera Abadi",
  address: "Semarang",
};

const report: CashReport = {
  start_date: "2026-12-27",
  end_date: "2026-12-28",
  opening_balance: 0,
  saldo_awal: 0,
  total_in: 15000,
  total_out: 28000,
  saldo_akhir: -13000,
  rows: [
    {
      id: 1,
      entry_date: "2026-12-27",
      description: "Air galon",
      type: "in",
      amount: 15000,
      balance: 15000,
    },
    {
      id: 2,
      entry_date: "2026-12-27",
      description: "Ongkos",
      type: "out",
      amount: 10000,
      balance: 5000,
    },
    {
      id: 3,
      entry_date: "2026-12-28",
      description: "test",
      type: "out",
      amount: 18000,
      balance: -13000,
    },
  ],
};

async function loadSheet(data: CashReport) {
  const buffer = await buildCashReportWorkbook(data, company);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const sheet = workbook.getWorksheet("Laporan Kas");
  if (!sheet) throw new Error("Sheet Laporan Kas tidak ditemukan");
  return sheet;
}

function findRow(sheet: ExcelJS.Worksheet, cellText: string) {
  let found: ExcelJS.Row | undefined;
  sheet.eachRow((row) => {
    const values = row.values as unknown[];
    if (values.includes(cellText)) found = row;
  });
  if (!found) throw new Error(`Baris dengan "${cellText}" tidak ditemukan`);
  return found;
}

describe("cash.export", () => {
  it("builds a formal sheet with header, summary, rows, and total", async () => {
    const sheet = await loadSheet(report);

    const values = (sheet.getSheetValues() ?? [])
      .flat()
      .filter((value) => value !== null && value !== undefined);

    expect(values).toContain("Sejahtera Abadi");
    expect(values).toContain("Semarang");
    expect(values).toContain("LAPORAN KAS");
    expect(
      values.some(
        (value) =>
          typeof value === "string" &&
          value.includes("27 Desember 2026 – 28 Desember 2026"),
      ),
    ).toBe(true);

    expect(findRow(sheet, "Saldo Awal").getCell(4).value).toBe(0);
    expect(findRow(sheet, "Total Uang Masuk").getCell(4).value).toBe(15000);
    expect(findRow(sheet, "Total Uang Keluar").getCell(4).value).toBe(28000);
    expect(findRow(sheet, "Saldo Akhir").getCell(4).value).toBe(-13000);

    const header = findRow(sheet, "Uang Masuk (Rp)");
    expect(header.getCell(1).value).toBe("No.");
    expect(header.getCell(6).value).toBe("Saldo (Rp)");

    const airRow = findRow(sheet, "Air galon");
    expect(airRow.getCell(4).value).toBe(15000);
    expect(airRow.getCell(5).value).toBeNull();
    expect(airRow.getCell(6).value).toBe(15000);

    const ongkosRow = findRow(sheet, "Ongkos");
    expect(ongkosRow.getCell(4).value).toBeNull();
    expect(ongkosRow.getCell(5).value).toBe(10000);
    expect(ongkosRow.getCell(6).value).toBe(5000);

    const totalRow = findRow(sheet, "TOTAL");
    expect(totalRow.getCell(4).value).toBe(15000);
    expect(totalRow.getCell(5).value).toBe(28000);
    expect(totalRow.getCell(6).value).toBe(-13000);
  });

  it("writes an empty-state row when there are no transactions", async () => {
    const sheet = await loadSheet({
      ...report,
      start_date: "2026-12-28",
      end_date: "2026-12-28",
      saldo_awal: 5000,
      total_in: 0,
      total_out: 0,
      saldo_akhir: 5000,
      rows: [],
    });

    expect(() =>
      findRow(sheet, "Tidak ada transaksi pada periode ini."),
    ).not.toThrow();
    expect(findRow(sheet, "Periode: 28 Desember 2026")).toBeDefined();
  });
});
