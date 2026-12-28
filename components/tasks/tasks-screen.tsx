"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  VIEW_LABELS,
  VIEWS,
  parseViewParams,
  viewHref,
} from "@/lib/tasks/views";
import { cn } from "@/lib/utils";
import { MonthView } from "./month-view";
import { InboxView, TodayView } from "./views";
import { WeekView } from "./week-view";

/** Сегодня / Неделя / Месяц / Входящие; the view and its day live in the address. */
export function TasksScreen() {
  const { view, day } = parseViewParams(useSearchParams());

  return (
    <>
      <nav
        aria-label="Вид задач"
        className="mb-4 grid grid-cols-4 gap-1 rounded-lg bg-muted p-1"
      >
        {VIEWS.map((item) => (
          <Link
            key={item}
            href={viewHref(item)}
            replace
            scroll={false}
            aria-current={item === view ? "page" : undefined}
            className={cn(
              "flex min-h-11 items-center justify-center rounded-md text-sm font-medium text-muted-foreground",
              item === view && "bg-background text-foreground shadow-sm",
            )}
          >
            {VIEW_LABELS[item]}
          </Link>
        ))}
      </nav>
      {view === "today" && <TodayView />}
      {view === "week" && <WeekView day={day} />}
      {view === "month" && <MonthView day={day} />}
      {view === "inbox" && <InboxView />}
    </>
  );
}
