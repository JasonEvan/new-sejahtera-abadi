import { cash_entries } from "@/drizzle/schema";
import db from "@/lib/drizzle";
import { and, asc, desc, eq, gte, lt, sql } from "drizzle-orm";
import { CashEntryType } from "./cash.types";

type CashEntryRow = {
  entry_date: Date;
  type: CashEntryType;
  description: string;
  amount: number;
  created_by: number | null;
};

export const cashRepository = {
  getEntries() {
    return db
      .select()
      .from(cash_entries)
      .orderBy(desc(cash_entries.entry_date), desc(cash_entries.id));
  },

  async getById(id: number) {
    const [entry] = await db
      .select()
      .from(cash_entries)
      .where(eq(cash_entries.id, id));
    return entry;
  },

  async create(data: CashEntryRow) {
    const [entry] = await db.insert(cash_entries).values(data).returning();
    return entry;
  },

  async update(id: number, data: CashEntryRow) {
    const [entry] = await db
      .update(cash_entries)
      .set({ ...data, updated_at: new Date() })
      .where(eq(cash_entries.id, id))
      .returning();
    return entry;
  },

  async delete(id: number) {
    await db.delete(cash_entries).where(eq(cash_entries.id, id));
  },

  getEntriesBetween(start: Date, endExclusive: Date) {
    return db
      .select()
      .from(cash_entries)
      .where(
        and(
          gte(cash_entries.entry_date, start),
          lt(cash_entries.entry_date, endExclusive),
        ),
      )
      .orderBy(asc(cash_entries.entry_date), asc(cash_entries.id));
  },

  async getBalanceBefore(date: Date) {
    const [row] = await db
      .select({
        total: sql<number>`COALESCE(SUM(CASE WHEN ${cash_entries.type} = 'in' THEN ${cash_entries.amount} ELSE -${cash_entries.amount} END), 0)`.mapWith(
          Number,
        ),
      })
      .from(cash_entries)
      .where(lt(cash_entries.entry_date, date));
    return Number(row?.total ?? 0);
  },

  async getTotalBalance() {
    const [row] = await db
      .select({
        total: sql<number>`COALESCE(SUM(CASE WHEN ${cash_entries.type} = 'in' THEN ${cash_entries.amount} ELSE -${cash_entries.amount} END), 0)`.mapWith(
          Number,
        ),
      })
      .from(cash_entries);
    return Number(row?.total ?? 0);
  },
};
