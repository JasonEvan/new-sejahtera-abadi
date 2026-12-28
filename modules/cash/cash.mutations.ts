import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { dialogs } from "@/lib/dialogs";
import {
  createCashEntry,
  deleteCashEntry,
  updateCashEntry,
} from "./cash.api";
import {
  addCashEntryKey,
  editCashEntryKey,
  getCashEntriesKey,
  invalidateCashReportKey,
} from "./cash.keys";

export const useCreateCashEntryMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: addCashEntryKey(),
    mutationFn: createCashEntry,
    onSuccess: (data) => {
      dialogs.close();
      toast.success(data.message || "Transaksi kas berhasil ditambahkan", {
        position: "bottom-right",
      });
      queryClient.invalidateQueries({ queryKey: getCashEntriesKey() });
      queryClient.invalidateQueries({ queryKey: invalidateCashReportKey() });
    },
  });
};

export const useUpdateCashEntryMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: editCashEntryKey(),
    mutationFn: updateCashEntry,
    onSuccess: (data) => {
      dialogs.close();
      toast.success(data.message || "Transaksi kas berhasil diperbarui", {
        position: "bottom-right",
      });
      queryClient.invalidateQueries({ queryKey: getCashEntriesKey() });
      queryClient.invalidateQueries({ queryKey: invalidateCashReportKey() });
    },
  });
};

export const useDeleteCashEntryMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteCashEntry,
    onSuccess: (data) => {
      toast.success(data.message || "Transaksi kas berhasil dihapus", {
        position: "bottom-right",
      });
      queryClient.invalidateQueries({ queryKey: getCashEntriesKey() });
      queryClient.invalidateQueries({ queryKey: invalidateCashReportKey() });
    },
  });
};
