export type CompanySettings = {
  id: number;
  name: string;
  address: string;
  timezone: string;
  opening_balance: number;
};

export type UpdateCompanySettingsInput = Omit<CompanySettings, "id">;
