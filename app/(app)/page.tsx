import { House } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageTitle } from "@/components/page-title";

export default function HomePage() {
  return (
    <>
      <PageTitle>Главная</PageTitle>
      <EmptyState
        icon={House}
        title="Пока пусто"
        hint="Здесь будет план на сегодня: задачи, рутина и деньги."
      />
    </>
  );
}
