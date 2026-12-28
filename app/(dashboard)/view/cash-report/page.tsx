import { PageTitle } from "@/components/shared/PageTitle";
import CashReportContent from "./_components/CashReportContent";

export const metadata = {
  title: "Laporan Kas",
  description: "Laporan uang masuk dan keluar harian.",
};

export default function CashReportPage() {
  return (
    <div className="space-y-4">
      <PageTitle
        title="Laporan Kas"
        subtitle="Lihat laporan uang masuk dan keluar per hari"
      />
      <CashReportContent />
    </div>
  );
}
