import type { Metadata } from "next";
import { Suspense } from "react";
import { ProjectPage } from "@/components/projects/project-page";
import { ProjectsSkeleton } from "@/components/projects/projects-skeleton";

export const metadata: Metadata = { title: "Проект" };

export default function Page({ params }: PageProps<"/projects/[id]">) {
  return (
    <Suspense fallback={<ProjectsSkeleton />}>
      <ProjectPage params={params} />
    </Suspense>
  );
}
