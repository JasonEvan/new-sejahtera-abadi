import { PageTitle } from "@/components/shared/PageTitle";
import CashContent from "./_components/CashContent";

export const metadata = {
  title: "Buku Kas",
  description: "Catat uang masuk dan keluar harian.",
};

export default function CashPage() {
  return (
    <div className="space-y-4">
      <PageTitle
        title="Buku Kas"
        subtitle="Catat dan pantau uang masuk dan keluar harian"
      />
      <CashContent />
    </div>
  );
}
