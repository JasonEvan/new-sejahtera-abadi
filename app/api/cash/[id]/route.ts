import { getSession } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { withErrorHandler } from "@/lib/withErrorHandler";
import { validate } from "@/lib/zod";
import { cashService } from "@/modules/cash/cash.service";
import { cashEntryValidation } from "@/modules/cash/cash.validation";
import { NextRequest, NextResponse } from "next/server";

export const PUT = withErrorHandler(
  async (
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> },
  ) => {
    const session = await getSession();
    if (!session || !session.permissions?.includes("cash.update")) {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }

    const cashId = Number((await params).id);
    if (isNaN(cashId)) {
      throw new AppError("ID transaksi kas tidak valid", 400);
    }

    const body = await request.json();
    const validatedBody = validate(body, cashEntryValidation);

    await cashService.updateCashEntry(cashId, validatedBody);
    return NextResponse.json({ message: "Transaksi kas berhasil diperbarui" });
  },
);

export const DELETE = withErrorHandler(
  async (
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> },
  ) => {
    const session = await getSession();
    if (!session || !session.permissions?.includes("cash.delete")) {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }

    const cashId = Number((await params).id);
    if (isNaN(cashId)) {
      throw new AppError("ID transaksi kas tidak valid", 400);
    }

    await cashService.deleteCashEntry(cashId);
    return NextResponse.json({ message: "Transaksi kas berhasil dihapus" });
  },
);
