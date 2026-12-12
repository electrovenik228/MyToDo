import { Archive } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageTitle } from "@/components/page-title";
import { Board } from "@/components/projects/board";
import { ProjectsSkeleton } from "@/components/projects/projects-skeleton";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Проекты" };

export default function ProjectsPage() {
  return (
    <>
      <div className="flex items-start justify-between">
        <PageTitle>Проекты</PageTitle>
        <Link
          href="/projects/archive"
          className={buttonVariants({
            variant: "ghost",
            className: "-mt-1.5 -mr-3 h-11 px-3",
          })}
        >
          <Archive aria-hidden />
          Архив
        </Link>
      </div>
      <Suspense fallback={<ProjectsSkeleton />}>
        <Board />
      </Suspense>
    </>
  );
}
