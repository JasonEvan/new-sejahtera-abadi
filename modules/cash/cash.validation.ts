import dayjs from "dayjs";
import z from "zod";

const dateString = z
  .string()
  .nonempty("Tanggal wajib diisi")
  .refine((date) => dayjs(date).isValid(), {
    error: "Tanggal tidak valid",
  });

export const cashEntryValidation = z.object({
  entry_date: dateString,
  type: z.enum(["in", "out"]),
  description: z
    .string()
    .trim()
    .max(500, "Keterangan maksimal 500 karakter"),
  amount: z
    .number({ error: "Nominal wajib diisi" })
    .int("Nominal harus bilangan bulat")
    .min(1, "Nominal harus lebih dari 0"),
});

export const cashReportValidation = z
  .object({
    start_date: dateString,
    end_date: dateString,
  })
  .refine((data) => !dayjs(data.end_date).isBefore(dayjs(data.start_date), "day"), {
    error: "Tanggal akhir tidak boleh sebelum tanggal awal",
    path: ["end_date"],
  });
