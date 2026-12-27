import { PageTitle } from "@/components/shared/PageTitle";
import { getSession } from "@/lib/auth";
import { AnalystChat } from "./_components/AnalystChat";
import { buildAnalystSuggestions } from "./_components/analyst-suggestions";

export default async function AiAnalystPage() {
  const session = await getSession();
  const suggestions = buildAnalystSuggestions(session?.permissions);

  return (
    <div className="flex h-[calc(100dvh-6rem)] min-h-[520px] flex-col gap-3">
      <PageTitle
        title="AI Analyst"
        subtitle="Asisten analisis bisnis berbasis AI"
      />
      <div className="min-h-0 flex-1 overflow-hidden rounded-xl border border-border bg-background">
        <AnalystChat suggestions={suggestions} />
      </div>
    </div>
  );
}
