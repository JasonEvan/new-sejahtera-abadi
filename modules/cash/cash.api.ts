import api from "@/lib/axios";
import {
  CashEntryInput,
  CashLedger,
  CashReport,
} from "./cash.types";

export async function getCashEntries() {
  const response = await api.get<CashLedger>("/cash");
  return response.data;
}

export async function createCashEntry(data: CashEntryInput) {
  const response = await api.post<{ message: string }>("/cash", data);
  return response.data;
}

export async function updateCashEntry({
  id,
  data,
}: {
  id: number;
  data: CashEntryInput;
}) {
  const response = await api.put<{ message: string }>(`/cash/${id}`, data);
  return response.data;
}

export async function deleteCashEntry(id: number) {
  const response = await api.delete<{ message: string }>(`/cash/${id}`);
  return response.data;
}

export async function getCashReport(startDate: string, endDate: string) {
  const response = await api.get<{ data: CashReport }>("/reports/cash", {
    params: { start_date: startDate, end_date: endDate },
  });
  return response.data;
}
