"use client";

import { Button } from "@/components/ui/button";
import { WEEKDAY_SHORT } from "@/lib/dates";

/** Seven toggles, 1 = Monday … 7 = Sunday. At least one day stays on. */
export function WeekdayPicker({
  days,
  onChange,
}: {
  days: readonly number[];
  onChange: (days: number[]) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Дни недели"
      className="grid grid-cols-7 gap-1"
    >
      {WEEKDAY_SHORT.map((label, index) => {
        const day = index + 1;
        const on = days.includes(day);
        return (
          <Button
            key={label}
            type="button"
            variant={on ? "default" : "outline"}
            aria-pressed={on}
            className="h-11 px-0"
            onClick={() => {
              const next = on
                ? days.filter((d) => d !== day)
                : [...days, day].sort((a, b) => a - b);
              if (next.length > 0) onChange(next);
            }}
          >
            {label}
          </Button>
        );
      })}
    </div>
  );
}
