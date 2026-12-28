import DatePicker from "@/components/shared/DatePicker";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  useCreateCashEntryMutation,
  useUpdateCashEntryMutation,
} from "@/modules/cash/cash.mutations";
import { CashEntry, CashEntryInput } from "@/modules/cash/cash.types";
import { cashEntryValidation } from "@/modules/cash/cash.validation";
import { zodResolver } from "@hookform/resolvers/zod";
import dayjs from "dayjs";
import { Controller, useForm } from "react-hook-form";

export default function CashForm({
  entry,
  defaultType = "in",
}: {
  entry?: CashEntry;
  defaultType?: "in" | "out";
}) {
  const isEdit = !!entry;
  const createMutation = useCreateCashEntryMutation();
  const updateMutation = useUpdateCashEntryMutation();

  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<CashEntryInput>({
    defaultValues: {
      entry_date: entry?.entry_date ?? dayjs().format("YYYY-MM-DD"),
      type: entry?.type ?? defaultType,
      description: entry?.description ?? "",
      amount: entry?.amount ?? 0,
    },
    mode: "onBlur",
    reValidateMode: "onChange",
    resolver: zodResolver(cashEntryValidation),
  });

  const onSubmit = (data: CashEntryInput) => {
    if (isEdit) {
      updateMutation.mutate({ id: entry.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  return (
    <form
      id="cash-entry-form"
      onSubmit={handleSubmit(onSubmit)}
      className="space-y-3"
    >
      <div className="grid grid-cols-2 gap-x-2">
        <Controller
          control={control}
          name="entry_date"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel>Tanggal</FieldLabel>
              <DatePicker
                id="cash-entry-date"
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                invalid={fieldState.invalid}
              />
              {fieldState.error && (
                <FieldError>{fieldState.error.message}</FieldError>
              )}
            </Field>
          )}
        />
        <Controller
          control={control}
          name="type"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel>Jenis</FieldLabel>
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger
                  id="cash-entry-type"
                  className="w-full"
                  aria-invalid={fieldState.invalid ? "true" : "false"}
                  onBlur={field.onBlur}
                >
                  <SelectValue placeholder="Pilih jenis" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="in">Masuk</SelectItem>
                  <SelectItem value="out">Keluar</SelectItem>
                </SelectContent>
              </Select>
              {fieldState.error && (
                <FieldError>{fieldState.error.message}</FieldError>
              )}
            </Field>
          )}
        />
      </div>

      <Field>
        <FieldLabel>Nominal</FieldLabel>
        <Input
          type="number"
          {...register("amount", { valueAsNumber: true })}
          placeholder="0"
        />
        {errors.amount && <FieldError>{errors.amount.message}</FieldError>}
      </Field>

      <Field>
        <FieldLabel>Keterangan</FieldLabel>
        <Input
          {...register("description")}
          placeholder="Contoh: air, ongkos kirim"
        />
        {errors.description && (
          <FieldError>{errors.description.message}</FieldError>
        )}
      </Field>
    </form>
  );
}
