import { Wallet } from "lucide-react";
import type { Metadata } from "next";
import { EmptyState } from "@/components/empty-state";
import { PageTitle } from "@/components/page-title";

export const metadata: Metadata = { title: "Деньги" };

export default function FinancePage() {
  return (
    <>
      <PageTitle>Деньги</PageTitle>
      <EmptyState
        icon={Wallet}
        title="Операций пока нет"
        hint="Здесь будут доходы, расходы и бюджет месяца."
      />
    </>
  );
}
