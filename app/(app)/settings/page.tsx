import { Settings } from "lucide-react";
import type { Metadata } from "next";
import { EmptyState } from "@/components/empty-state";
import { PageTitle } from "@/components/page-title";

export const metadata: Metadata = { title: "Настройки" };

export default function SettingsPage() {
  return (
    <>
      <PageTitle>Настройки</PageTitle>
      <EmptyState
        icon={Settings}
        title="Настроек пока нет"
        hint="Здесь будут уведомления, Telegram и экспорт данных."
      />
    </>
  );
}
