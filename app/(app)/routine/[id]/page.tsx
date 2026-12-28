import type { Metadata } from "next";
import { Suspense } from "react";
import { HabitPage } from "@/components/habits/habit-page";
import { RoutineSkeleton } from "@/components/habits/routine-screen";

export const metadata: Metadata = { title: "Привычка" };

export default function Page({ params }: PageProps<"/routine/[id]">) {
  return (
    <Suspense fallback={<RoutineSkeleton />}>
      <HabitPage params={params} />
    </Suspense>
  );
}
