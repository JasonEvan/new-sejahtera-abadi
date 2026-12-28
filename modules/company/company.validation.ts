import { z } from "zod";

export const companySchema = z.object({
  name: z.string().min(1, "Nama perusahaan wajib diisi"),
  address: z.string().min(1, "Alamat perusahaan wajib diisi"),
  timezone: z.string().min(1, "Zona waktu wajib diisi"),
  opening_balance: z
    .number({ error: "Saldo awal wajib diisi" })
    .int("Saldo awal harus bilangan bulat")
    .min(0, "Saldo awal tidak boleh negatif"),
});

export type CompanyFormValues = z.infer<typeof companySchema>;
