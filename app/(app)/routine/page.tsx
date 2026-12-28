import type { Metadata } from "next";
import { Suspense } from "react";
import {
  RoutineScreen,
  RoutineSkeleton,
} from "@/components/habits/routine-screen";
import { PageTitle } from "@/components/page-title";

export const metadata: Metadata = { title: "Рутина" };

export default function RoutinePage() {
  return (
    <>
      <PageTitle>Рутина</PageTitle>
      {/* The day comes from the address, which is read in the browser. */}
      <Suspense fallback={<RoutineSkeleton />}>
        <RoutineScreen />
      </Suspense>
    </>
  );
}
