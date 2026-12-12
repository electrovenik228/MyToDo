import { FolderKanban } from "lucide-react";
import type { Metadata } from "next";
import { EmptyState } from "@/components/empty-state";
import { PageTitle } from "@/components/page-title";

export const metadata: Metadata = { title: "Проекты" };

export default function ProjectsPage() {
  return (
    <>
      <PageTitle>Проекты</PageTitle>
      <EmptyState
        icon={FolderKanban}
        title="Проектов пока нет"
        hint="Здесь будет доска: от идеи до готового проекта."
      />
    </>
  );
}
