import { useId } from "react";
import { formatDay } from "@/lib/dates";
import { getHeatmap, summarize, type HeatmapWeek } from "@/lib/habits/heatmap";
import type { HabitHistory } from "@/lib/habits/schemas";
import type { DayState } from "@/lib/habits/streaks";
import { cn } from "@/lib/utils";

const STATE_LABELS: Record<DayState, string> = {
  done: "Готово",
  started: "Начато",
  missed: "Пропуск",
  off: "Не нужно",
};

// Not by color alone: a started day is an outline, a completed one is solid.
const STATE_CLASSES: Record<DayState, string> = {
  done: "bg-brand",
  started: "border-[1.5px] border-brand bg-brand/20",
  missed: "bg-foreground/25",
  off: "bg-foreground/[0.07]",
};

/** Half a year is 27 columns; the second half has one less and keeps the cell size. */
const HALF = 27;

/** The last 53 weeks: two half-years one under the other on a phone, one row on a PC. */
export function Heatmap({
  history,
  today,
}: {
  history: HabitHistory;
  today: string;
}) {
  const captionId = useId();
  const weeks = getHeatmap(history, today);
  const { done, missed } = summarize(weeks, today);

  return (
    <figure aria-labelledby={captionId} data-testid="heatmap">
      <div className="flex flex-col gap-3 md:flex-row md:gap-[2px]">
        <HalfYear weeks={weeks.slice(0, HALF)} />
        <HalfYear weeks={weeks.slice(HALF)} />
      </div>
      <figcaption id={captionId} className="mt-3 text-sm">
        За год: готово — {done}, пропущено — {missed}
      </figcaption>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {(["done", "started", "missed", "off"] as const).map((state) => (
          <li key={state} className="flex items-center gap-1.5">
            <Cell state={state} className="size-3" />
            {STATE_LABELS[state]}
          </li>
        ))}
      </ul>
    </figure>
  );
}

function HalfYear({ weeks }: { weeks: readonly HeatmapWeek[] }) {
  return (
    <div aria-hidden className="grid flex-1 grid-cols-27 gap-[2px]">
      {weeks.map(({ month, days }, index) => (
        <div key={days[0].day} className="flex min-w-0 flex-col gap-[2px]">
          {/* The name is wider than its column; at the edge it would not fit. */}
          <span className="h-4 text-[0.6875rem] leading-4 whitespace-nowrap text-muted-foreground">
            {index < HALF - 2 && month}
          </span>
          {days.map(({ day, state }) => (
            <Cell
              key={day}
              state={state}
              title={`${formatDay(day)}: ${STATE_LABELS[state].toLowerCase()}`}
              className="aspect-square w-full"
            />
          ))}
        </div>
      ))}
    </div>
  );
}

function Cell({
  state,
  title,
  className,
}: {
  state: DayState;
  title?: string;
  className?: string;
}) {
  return (
    <span
      title={title}
      data-state={state}
      className={cn("block rounded-[2px]", STATE_CLASSES[state], className)}
    />
  );
}
