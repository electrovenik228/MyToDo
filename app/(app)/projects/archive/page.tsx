import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageTitle } from "@/components/page-title";
import { ArchiveList } from "@/components/projects/archive-list";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Архив" };

export default function ArchivePage() {
  return (
    <>
      <Link
        href="/projects"
        className={buttonVariants({
          variant: "ghost",
          className: "-ml-2 h-11 px-2 text-muted-foreground",
        })}
      >
        <ArrowLeft aria-hidden />
        Проекты
      </Link>
      <PageTitle>Архив</PageTitle>
      <ArchiveList />
    </>
  );
}
