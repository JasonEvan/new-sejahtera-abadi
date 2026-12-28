"use client";

import { CashReportRow } from "@/modules/cash/cash.types";
import { createColumnHelper } from "@tanstack/react-table";
import dayjs from "dayjs";

const columnHelper = createColumnHelper<CashReportRow>();

const formatCurrency = (value: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);

export const columns = [
  columnHelper.display({
    id: "number",
    header: "No.",
    cell: ({ row }) => row.index + 1,
  }),
  columnHelper.accessor("entry_date", {
    header: "Tanggal",
    cell: (info) => dayjs(info.getValue()).format("DD/MM/YYYY"),
  }),
  columnHelper.accessor("description", {
    header: "Keterangan",
    cell: (info) => info.getValue() || "-",
  }),
  columnHelper.display({
    id: "in",
    header: () => <div className="text-right">Masuk</div>,
    cell: ({ row }) =>
      row.original.type === "in" ? (
        <div className="text-right font-medium text-emerald-600">
          {formatCurrency(row.original.amount)}
        </div>
      ) : null,
  }),
  columnHelper.display({
    id: "out",
    header: () => <div className="text-right">Keluar</div>,
    cell: ({ row }) =>
      row.original.type === "out" ? (
        <div className="text-right font-medium text-destructive">
          {formatCurrency(row.original.amount)}
        </div>
      ) : null,
  }),
  columnHelper.accessor("balance", {
    header: () => <div className="text-right">Saldo</div>,
    cell: (info) => (
      <div className="text-right font-semibold">
        {formatCurrency(info.getValue())}
      </div>
    ),
  }),
];
