import { getSession } from "@/lib/auth";
import { withErrorHandler } from "@/lib/withErrorHandler";
import { validate } from "@/lib/zod";
import { cashService } from "@/modules/cash/cash.service";
import { cashEntryValidation } from "@/modules/cash/cash.validation";
import { NextRequest, NextResponse } from "next/server";

export const GET = withErrorHandler(async () => {
  const session = await getSession();

  if (!session || !session.permissions?.includes("cash.view")) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const [data, currentBalance] = await Promise.all([
    cashService.getCashEntries(),
    cashService.getCurrentBalance(),
  ]);
  return NextResponse.json({ data, current_balance: currentBalance });
});

export const POST = withErrorHandler(async (request: NextRequest) => {
  const session = await getSession();

  if (!session || !session.permissions?.includes("cash.create")) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const validatedBody = validate(body, cashEntryValidation);

  await cashService.createCashEntry(validatedBody, session.id);
  return NextResponse.json(
    { message: "Transaksi kas berhasil ditambahkan" },
    { status: 201 },
  );
});
