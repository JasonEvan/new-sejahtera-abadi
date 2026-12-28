import { getSession } from "@/lib/auth";
import { withErrorHandler } from "@/lib/withErrorHandler";
import { validate } from "@/lib/zod";
import { companyRepository } from "@/modules/company/company.repository";
import { buildCashReportWorkbook } from "@/modules/cash/cash.export";
import { cashService } from "@/modules/cash/cash.service";
import { cashReportValidation } from "@/modules/cash/cash.validation";
import { NextRequest, NextResponse } from "next/server";

export const GET = withErrorHandler(async (request: NextRequest) => {
  const session = await getSession();

  if (!session || !session.permissions?.includes("cash.view")) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const searchParams = request.nextUrl.searchParams;
  const query = validate(
    {
      start_date: searchParams.get("start_date") ?? "",
      end_date: searchParams.get("end_date") ?? "",
    },
    cashReportValidation,
  );

  const [report, company] = await Promise.all([
    cashService.getCashReport(query.start_date, query.end_date),
    companyRepository.getSettings(),
  ]);

  const workbook = await buildCashReportWorkbook(report, {
    name: company.name,
    address: company.address,
  });

  const filename = `Laporan-Kas-${report.start_date}_sd_${report.end_date}.xlsx`;

  return new NextResponse(workbook, {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
});
