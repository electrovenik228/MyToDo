"use client";

import { CalendarArrowUp, CalendarDays, Sun, Sunrise } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { addDays, isValidDay, weekStart } from "@/lib/dates";
import { useMoveTasks } from "@/lib/tasks/mutations";
import type { Task } from "@/lib/tasks/queries";
import { useToday } from "@/lib/use-today";

const itemClass = "h-14 justify-start gap-3 px-4 text-base";

/** Swipe left or «Перенести» in the menu: tomorrow, next week or a chosen day. */
export function MoveSheet({
  task,
  onClose,
}: {
  task: Task | null;
  onClose: () => void;
}) {
  const { moveTask } = useMoveTasks();
  const [picked, setPicked] = useState("");
  const now = useToday();

  const move = (day: string) => {
    if (task) moveTask(task, day);
    setPicked("");
    onClose();
  };

  const options = !now
    ? []
    : [
        // Overdue and inbox tasks often go to today.
        ...(task?.due_date !== now
          ? [{ label: "Сегодня", day: now, icon: Sun }]
          : []),
        { label: "Завтра", day: addDays(now, 1), icon: Sunrise },
        {
          label: "Следующая неделя",
          day: addDays(weekStart(now), 7),
          icon: CalendarArrowUp,
        },
      ];

  return (
    <Sheet open={task !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="rounded-t-xl pb-[env(safe-area-inset-bottom)] md:mx-auto md:max-w-md"
      >
        <SheetHeader className="pb-0">
          <SheetTitle>Перенести</SheetTitle>
          <SheetDescription className="truncate">
            {task?.title}
          </SheetDescription>
        </SheetHeader>
        <div className="flex flex-col px-2 pb-4">
          {options.map(({ label, day, icon: Icon }) => (
            <Button
              key={label}
              variant="ghost"
              className={itemClass}
              onClick={() => move(day)}
            >
              <Icon className="size-5" aria-hidden />
              {label}
            </Button>
          ))}
          <form
            className="flex items-center gap-2 px-2 pt-2"
            onSubmit={(event) => {
              event.preventDefault();
              if (isValidDay(picked)) move(picked);
            }}
          >
            <CalendarDays
              className="ml-2 size-5 shrink-0 text-muted-foreground"
              aria-hidden
            />
            <Input
              type="date"
              aria-label="Выбрать дату"
              value={picked}
              onChange={(event) => setPicked(event.target.value)}
              className="h-11 flex-1"
            />
            <Button
              type="submit"
              className="h-11 px-4"
              disabled={!isValidDay(picked)}
            >
              Перенести
            </Button>
          </form>
        </div>
      </SheetContent>
    </Sheet>
  );
}
