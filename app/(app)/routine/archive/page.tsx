import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { HabitArchive } from "@/components/habits/habit-archive";
import { PageTitle } from "@/components/page-title";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Архив привычек" };

export default function HabitArchivePage() {
  return (
    <>
      <Link
        href="/routine"
        className={buttonVariants({
          variant: "ghost",
          className: "-ml-2 h-11 px-2 text-muted-foreground",
        })}
      >
        <ArrowLeft aria-hidden />
        Рутина
      </Link>
      <PageTitle>Архив привычек</PageTitle>
      <HabitArchive />
    </>
  );
}
