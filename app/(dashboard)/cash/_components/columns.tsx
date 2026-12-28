"use client";

import { Button } from "@/components/ui/button";
import { alertDialogs } from "@/lib/alert-dialogs";
import { dialogs } from "@/lib/dialogs";
import { CashEntry } from "@/modules/cash/cash.types";
import {
  useDeleteCashEntryMutation,
} from "@/modules/cash/cash.mutations";
import { editCashEntryKey } from "@/modules/cash/cash.keys";
import { useMe } from "@/modules/user/user.queries";
import { createColumnHelper } from "@tanstack/react-table";
import dayjs from "dayjs";
import { Pencil, Trash2 } from "lucide-react";
import { useCallback, useMemo } from "react";
import CashForm from "./CashForm";

const columnHelper = createColumnHelper<CashEntry>();

const formatCurrency = (value: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);

export const useColumns = () => {
  const deleteMutation = useDeleteCashEntryMutation();
  const { data: user } = useMe();

  function handleEdit(entry: CashEntry) {
    dialogs.open({
      title: "Edit Transaksi Kas",
      description: "Ubah data transaksi kas",
      type: "form",
      formId: "cash-entry-form",
      mutationKey: editCashEntryKey(),
      children: <CashForm entry={entry} />,
    });
  }

  const handleDelete = useCallback(
    (id: number) => {
      alertDialogs.open({
        title: "Hapus Transaksi Kas",
        description: "Apakah Anda yakin ingin menghapus transaksi ini?",
        onConfirm: () => {
          alertDialogs.close();
          deleteMutation.mutate(id);
        },
      });
    },
    [deleteMutation],
  );

  const canUpdate = user?.permissions?.includes("cash.update");
  const canDelete = user?.permissions?.includes("cash.delete");

  return useMemo(
    () => [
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
      columnHelper.accessor("amount", {
        header: () => <div className="text-right">Masuk</div>,
        cell: (info) =>
          info.row.original.type === "in" ? (
            <div className="text-right font-medium text-emerald-600">
              {formatCurrency(info.getValue())}
            </div>
          ) : null,
      }),
      columnHelper.accessor("amount", {
        id: "out",
        header: () => <div className="text-right">Keluar</div>,
        cell: (info) =>
          info.row.original.type === "out" ? (
            <div className="text-right font-medium text-destructive">
              {formatCurrency(info.getValue())}
            </div>
          ) : null,
      }),
      columnHelper.display({
        id: "actions",
        header: "Aksi",
        cell: ({ row }) => (
          <div className="flex gap-x-2">
            {canUpdate && (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => handleEdit(row.original)}
              >
                <Pencil />
              </Button>
            )}
            {canDelete && (
              <Button
                variant="ghost"
                size="icon"
                className="text-destructive"
                onClick={() => handleDelete(row.original.id)}
              >
                <Trash2 />
              </Button>
            )}
          </div>
        ),
      }),
    ],
    [handleDelete, canUpdate, canDelete],
  );
};
