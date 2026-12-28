import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";
import { AppError } from "@/lib/errors";
import { companyRepository } from "../company/company.repository";
import { cashRepository } from "./cash.repository";
import {
  CashEntry,
  CashEntryInput,
  CashEntryType,
  CashReport,
} from "./cash.types";

dayjs.extend(utc);
dayjs.extend(timezone);

const formatDate = (date: Date, tz: string) =>
  dayjs(date).tz(tz).format("YYYY-MM-DD");

const localStartOfDay = (date: string, tz: string) =>
  dayjs.tz(date, tz).startOf("day");

export const cashService = {
  async getCashEntries(): Promise<CashEntry[]> {
    const settings = await companyRepository.getSettings();
    const entries = await cashRepository.getEntries();

    return entries.map((entry) => ({
      id: entry.id,
      entry_date: formatDate(entry.entry_date, settings.timezone),
      type: entry.type as CashEntryType,
      description: entry.description,
      amount: entry.amount,
      created_by: entry.created_by,
    }));
  },

  async getCurrentBalance() {
    const settings = await companyRepository.getSettings();
    const netTotal = await cashRepository.getTotalBalance();
    return (settings.opening_balance ?? 0) + netTotal;
  },

  async createCashEntry(input: CashEntryInput, userId?: number) {
    const settings = await companyRepository.getSettings();
    return cashRepository.create({
      entry_date: localStartOfDay(input.entry_date, settings.timezone).toDate(),
      type: input.type,
      description: input.description,
      amount: input.amount,
      created_by: userId ?? null,
    });
  },

  async updateCashEntry(id: number, input: CashEntryInput) {
    const existing = await cashRepository.getById(id);
    if (!existing) {
      throw new AppError("Transaksi kas tidak ditemukan", 404);
    }

    const settings = await companyRepository.getSettings();
    return cashRepository.update(id, {
      entry_date: localStartOfDay(input.entry_date, settings.timezone).toDate(),
      type: input.type,
      description: input.description,
      amount: input.amount,
      created_by: existing.created_by,
    });
  },

  async deleteCashEntry(id: number) {
    const existing = await cashRepository.getById(id);
    if (!existing) {
      throw new AppError("Transaksi kas tidak ditemukan", 404);
    }
    await cashRepository.delete(id);
  },

  async getCashReport(
    startDate: string,
    endDate: string,
  ): Promise<CashReport> {
    const settings = await companyRepository.getSettings();
    const tz = settings.timezone;
    const start = localStartOfDay(startDate, tz);
    const end = localStartOfDay(endDate, tz);

    if (!start.isValid() || !end.isValid()) {
      throw new AppError("Tanggal laporan tidak valid", 400);
    }
    if (end.isBefore(start, "day")) {
      throw new AppError("Tanggal akhir tidak boleh sebelum tanggal awal", 400);
    }

    const endExclusive = end.add(1, "day");
    const [balanceBefore, entries] = await Promise.all([
      cashRepository.getBalanceBefore(start.toDate()),
      cashRepository.getEntriesBetween(
        start.toDate(),
        endExclusive.toDate(),
      ),
    ]);

    const openingBalance = settings.opening_balance ?? 0;
    const saldoAwal = openingBalance + balanceBefore;
    let runningBalance = saldoAwal;
    let totalIn = 0;
    let totalOut = 0;

    const rows = entries.map((entry) => {
      const type = entry.type as CashEntryType;
      if (type === "in") {
        totalIn += entry.amount;
        runningBalance += entry.amount;
      } else {
        totalOut += entry.amount;
        runningBalance -= entry.amount;
      }

      return {
        id: entry.id,
        entry_date: formatDate(entry.entry_date, tz),
        description: entry.description,
        type,
        amount: entry.amount,
        balance: runningBalance,
      };
    });

    return {
      start_date: start.format("YYYY-MM-DD"),
      end_date: end.format("YYYY-MM-DD"),
      opening_balance: openingBalance,
      saldo_awal: saldoAwal,
      total_in: totalIn,
      total_out: totalOut,
      saldo_akhir: runningBalance,
      rows,
    };
  },
};
