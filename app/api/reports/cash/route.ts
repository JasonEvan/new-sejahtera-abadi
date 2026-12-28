import { getSession } from "@/lib/auth";
import { withErrorHandler } from "@/lib/withErrorHandler";
import { validate } from "@/lib/zod";
import { cashService } from "@/modules/cash/cash.service";
import { cashReportValidation } from "@/modules/cash/cash.validation";
import { NextRequest, NextResponse } from "next/server";

export const GET = withErrorHandler(async (request: NextRequest) => {
  const session = await getSession();

  if (!session || !session.permissions?.includes("cash.view")) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const searchParams = request.nextUrl.searchParams;
  const validatedQuery = validate(
    {
      start_date: searchParams.get("start_date") ?? "",
      end_date: searchParams.get("end_date") ?? "",
    },
    cashReportValidation,
  );

  const data = await cashService.getCashReport(
    validatedQuery.start_date,
    validatedQuery.end_date,
  );
  return NextResponse.json({ data });
});
