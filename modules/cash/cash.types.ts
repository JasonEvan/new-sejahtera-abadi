export type CashEntryType = "in" | "out";

export type CashEntryInput = {
  entry_date: string;
  type: CashEntryType;
  description: string;
  amount: number;
};

export interface CashEntry {
  id: number;
  entry_date: string;
  type: CashEntryType;
  description: string;
  amount: number;
  created_by: number | null;
}

export interface CashLedger {
  data: CashEntry[];
  current_balance: number;
}

export interface CashReportRow {
  id: number;
  entry_date: string;
  description: string;
  type: CashEntryType;
  amount: number;
  balance: number;
}

export interface CashReport {
  start_date: string;
  end_date: string;
  opening_balance: number;
  saldo_awal: number;
  total_in: number;
  total_out: number;
  saldo_akhir: number;
  rows: CashReportRow[];
}
