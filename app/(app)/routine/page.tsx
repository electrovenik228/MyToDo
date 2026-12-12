import { Repeat } from "lucide-react";
import type { Metadata } from "next";
import { EmptyState } from "@/components/empty-state";
import { PageTitle } from "@/components/page-title";

export const metadata: Metadata = { title: "Рутина" };

export default function RoutinePage() {
  return (
    <>
      <PageTitle>Рутина</PageTitle>
      <EmptyState
        icon={Repeat}
        title="Привычек пока нет"
        hint="Здесь будут ежедневные привычки и серии."
      />
    </>
  );
}
