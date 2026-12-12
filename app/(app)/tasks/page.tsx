import { ListTodo } from "lucide-react";
import type { Metadata } from "next";
import { EmptyState } from "@/components/empty-state";
import { PageTitle } from "@/components/page-title";

export const metadata: Metadata = { title: "Задачи" };

export default function TasksPage() {
  return (
    <>
      <PageTitle>Задачи</PageTitle>
      <EmptyState
        icon={ListTodo}
        title="Задач пока нет"
        hint="Здесь будут задачи на сегодня, неделю и месяц."
      />
    </>
  );
}
