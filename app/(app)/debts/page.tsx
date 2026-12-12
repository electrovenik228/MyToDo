import { HandCoins } from "lucide-react";
import type { Metadata } from "next";
import { EmptyState } from "@/components/empty-state";
import { PageTitle } from "@/components/page-title";

export const metadata: Metadata = { title: "Долги" };

export default function DebtsPage() {
  return (
    <>
      <PageTitle>Долги</PageTitle>
      <EmptyState
        icon={HandCoins}
        title="Долгов пока нет"
        hint="Здесь будет видно, кто кому должен и до какого срока."
      />
    </>
  );
}
