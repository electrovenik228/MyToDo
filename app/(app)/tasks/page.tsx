import type { Metadata } from "next";
import { Suspense } from "react";
import { PageTitle } from "@/components/page-title";
import { TasksScreen } from "@/components/tasks/tasks-screen";
import { ListSkeleton } from "@/components/tasks/views";

export const metadata: Metadata = { title: "Задачи" };

export default function TasksPage() {
  return (
    <>
      <PageTitle>Задачи</PageTitle>
      {/* The view comes from the address, which is read in the browser. */}
      <Suspense fallback={<ListSkeleton />}>
        <TasksScreen />
      </Suspense>
    </>
  );
}
