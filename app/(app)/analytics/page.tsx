import { ChartColumn } from "lucide-react";
import type { Metadata } from "next";
import { EmptyState } from "@/components/empty-state";
import { PageTitle } from "@/components/page-title";

export const metadata: Metadata = { title: "Аналитика" };

export default function AnalyticsPage() {
  return (
    <>
      <PageTitle>Аналитика</PageTitle>
      <EmptyState
        icon={ChartColumn}
        title="Данных пока нет"
        hint="Здесь будут графики по деньгам, задачам и рутине."
      />
    </>
  );
}
