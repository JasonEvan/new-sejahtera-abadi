import ExcelJS from "exceljs";
import dayjs from "dayjs";
import { CashReport } from "./cash.types";

type CashReportCompany = {
  name: string;
  address: string;
};

const IDR_FORMAT = "#,##0;[Red]-#,##0";

const BORDER: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: "FFBFBFBF" } },
  left: { style: "thin", color: { argb: "FFBFBFBF" } },
  bottom: { style: "thin", color: { argb: "FFBFBFBF" } },
  right: { style: "thin", color: { argb: "FFBFBFBF" } },
};

function formatLongDate(date: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(dayjs(date).toDate());
}

export async function buildCashReportWorkbook(
  report: CashReport,
  company: CashReportCompany,
): Promise<ArrayBuffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = company.name;
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("Laporan Kas");
  sheet.columns = [
    { width: 6 },
    { width: 14 },
    { width: 44 },
    { width: 17 },
    { width: 17 },
    { width: 19 },
  ];

  const titleRow = sheet.addRow([company.name]);
  sheet.mergeCells(titleRow.number, 1, titleRow.number, 6);
  titleRow.getCell(1).font = { bold: true, size: 14 };
  titleRow.getCell(1).alignment = { horizontal: "center" };

  if (company.address.trim()) {
    const addressRow = sheet.addRow([company.address.trim()]);
    sheet.mergeCells(addressRow.number, 1, addressRow.number, 6);
    addressRow.getCell(1).font = { size: 10, color: { argb: "FF595959" } };
    addressRow.getCell(1).alignment = {
      horizontal: "center",
      wrapText: true,
    };
    addressRow.height = 30;
  }

  const reportTitleRow = sheet.addRow(["LAPORAN KAS"]);
  sheet.mergeCells(reportTitleRow.number, 1, reportTitleRow.number, 6);
  reportTitleRow.getCell(1).font = { bold: true, size: 16 };
  reportTitleRow.getCell(1).alignment = { horizontal: "center" };
  reportTitleRow.height = 24;

  const periodLabel =
    report.start_date === report.end_date
      ? formatLongDate(report.start_date)
      : `${formatLongDate(report.start_date)} – ${formatLongDate(report.end_date)}`;
  const periodRow = sheet.addRow([`Periode: ${periodLabel}`]);
  sheet.mergeCells(periodRow.number, 1, periodRow.number, 6);
  periodRow.getCell(1).font = { italic: true, size: 11 };
  periodRow.getCell(1).alignment = { horizontal: "center" };

  sheet.addRow([]);

  const addSummaryRow = (label: string, value: number, emphasize = false) => {
    const row = sheet.addRow([label, null, null, value, null, null]);
    sheet.mergeCells(row.number, 1, row.number, 3);
    sheet.mergeCells(row.number, 4, row.number, 6);

    for (let col = 1; col <= 6; col++) {
      const cell = sheet.getCell(row.number, col);
      cell.border = BORDER;
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: emphasize ? "FFFFF2CC" : "FFF2F2F2" },
      };
    }

    row.getCell(1).font = { bold: emphasize };
    row.getCell(4).numFmt = IDR_FORMAT;
    row.getCell(4).font = { bold: emphasize };
    row.getCell(4).alignment = { horizontal: "right" };
  };

  addSummaryRow("Saldo Awal", report.saldo_awal);
  addSummaryRow("Total Uang Masuk", report.total_in);
  addSummaryRow("Total Uang Keluar", report.total_out);
  addSummaryRow("Saldo Akhir", report.saldo_akhir, true);

  sheet.addRow([]);

  const headerRow = sheet.addRow([
    "No.",
    "Tanggal",
    "Keterangan",
    "Uang Masuk (Rp)",
    "Uang Keluar (Rp)",
    "Saldo (Rp)",
  ]);
  headerRow.height = 22;
  headerRow.eachCell({ includeEmpty: true }, (cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF1F3864" },
    };
    cell.alignment = {
      horizontal: "center",
      vertical: "middle",
      wrapText: true,
    };
    cell.border = BORDER;
  });

  if (report.rows.length === 0) {
    const emptyRow = sheet.addRow([
      "Tidak ada transaksi pada periode ini.",
    ]);
    sheet.mergeCells(emptyRow.number, 1, emptyRow.number, 6);
    emptyRow.getCell(1).font = { italic: true, color: { argb: "FF7F7F7F" } };
    emptyRow.getCell(1).alignment = { horizontal: "center" };
    for (let col = 1; col <= 6; col++) {
      sheet.getCell(emptyRow.number, col).border = BORDER;
    }
  } else {
    report.rows.forEach((entry, index) => {
      const row = sheet.addRow([
        index + 1,
        dayjs(entry.entry_date).toDate(),
        entry.description || "-",
        entry.type === "in" ? entry.amount : null,
        entry.type === "out" ? entry.amount : null,
        entry.balance,
      ]);

      row.eachCell({ includeEmpty: true }, (cell) => {
        cell.border = BORDER;
        cell.alignment = { vertical: "middle" };
      });
      row.getCell(1).alignment = { horizontal: "center" };
      row.getCell(2).numFmt = "dd/mm/yyyy";
      row.getCell(2).alignment = { horizontal: "center" };
      row.getCell(3).alignment = { wrapText: true };
      row.getCell(4).numFmt = IDR_FORMAT;
      row.getCell(4).alignment = { horizontal: "right" };
      row.getCell(5).numFmt = IDR_FORMAT;
      row.getCell(5).alignment = { horizontal: "right" };
      row.getCell(6).numFmt = IDR_FORMAT;
      row.getCell(6).alignment = { horizontal: "right" };
    });

    const totalRow = sheet.addRow([
      "TOTAL",
      null,
      null,
      report.total_in,
      report.total_out,
      report.saldo_akhir,
    ]);
    sheet.mergeCells(totalRow.number, 1, totalRow.number, 3);
    for (let col = 1; col <= 6; col++) {
      const cell = sheet.getCell(totalRow.number, col);
      cell.border = BORDER;
      cell.font = { bold: true };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFF2F2F2" },
      };
    }
    totalRow.getCell(1).alignment = { horizontal: "center" };
    totalRow.getCell(4).numFmt = IDR_FORMAT;
    totalRow.getCell(4).alignment = { horizontal: "right" };
    totalRow.getCell(5).numFmt = IDR_FORMAT;
    totalRow.getCell(5).alignment = { horizontal: "right" };
    totalRow.getCell(6).numFmt = IDR_FORMAT;
    totalRow.getCell(6).alignment = { horizontal: "right" };
  }

  sheet.addRow([]);
  const printedRow = sheet.addRow([
    `Dicetak pada: ${dayjs().format("DD/MM/YYYY HH:mm")}`,
  ]);
  sheet.mergeCells(printedRow.number, 1, printedRow.number, 6);
  printedRow.getCell(1).font = {
    italic: true,
    size: 9,
    color: { argb: "FF7F7F7F" },
  };
  printedRow.getCell(1).alignment = { horizontal: "right" };

  sheet.views = [{ state: "frozen", ySplit: headerRow.number }];
  sheet.pageSetup = {
    paperSize: 9,
    orientation: "portrait",
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    margins: {
      left: 0.5,
      right: 0.5,
      top: 0.6,
      bottom: 0.6,
      header: 0.3,
      footer: 0.3,
    },
    printTitlesRow: `${headerRow.number}:${headerRow.number}`,
  };
  sheet.headerFooter = { oddFooter: "&CHalaman &P dari &N" };

  return workbook.xlsx.writeBuffer();
}
