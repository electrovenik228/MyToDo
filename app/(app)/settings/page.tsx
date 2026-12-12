import { LogOut, Settings } from "lucide-react";
import type { Metadata } from "next";
import { EmptyState } from "@/components/empty-state";
import { PageTitle } from "@/components/page-title";
import { Button } from "@/components/ui/button";
import { signOut } from "@/lib/auth/actions";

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
      <form action={signOut} className="mt-6">
        <Button
          type="submit"
          variant="outline"
          className="h-11 w-full gap-2 sm:w-auto sm:px-6"
        >
          <LogOut className="size-5" aria-hidden />
          Выйти
        </Button>
      </form>
    </>
  );
}
