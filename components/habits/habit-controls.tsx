"use client";

import { Check, Minus, Plus } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLogHabit, type HabitWithHistory } from "@/lib/habits/queries";
import { MAX_VALUE, parseValue } from "@/lib/habits/schemas";
import { isDone, valueOn } from "@/lib/habits/streaks";
import { cn } from "@/lib/utils";

type Props = {
  item: HabitWithHistory;
  day: string;
  /** Tells apart the same habit on several days for screen readers. */
  label: string;
};

/** One tap: done, and back. */
export function HabitCheck({ item, day, label }: Props) {
  const { toggle } = useLogHabit(item, day);
  const done = isDone(item.history, day);
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={done}
      aria-label={`Готово: ${label}`}
      onClick={toggle}
      className="flex size-12 shrink-0 touch-manipulation items-center justify-center"
    >
      <span
        className={cn(
          "flex size-8 items-center justify-center rounded-full border-2",
          done
            ? "border-brand bg-brand text-background"
            : "border-muted-foreground",
        )}
      >
        {done && <Check className="size-5" strokeWidth={3} aria-hidden />}
      </span>
    </button>
  );
}

/** − value +; a tap on the value opens a number field. */
export function HabitStepper({
  item,
  day,
  label,
  suffix,
  className,
}: Props & { suffix?: string; className?: string }) {
  const { step } = useLogHabit(item, day);
  const [editing, setEditing] = useState(false);
  const value = valueOn(item.history, day);
  const stepClass = "size-11 shrink-0 touch-manipulation";

  return (
    <div className={cn("flex items-center gap-1", className)}>
      <Button
        variant="outline"
        size="icon"
        className={stepClass}
        aria-label={`Меньше: ${label}`}
        disabled={value === 0}
        onClick={() => step(-1)}
      >
        <Minus aria-hidden />
      </Button>
      {editing ? (
        <ValueInput
          item={item}
          day={day}
          label={label}
          value={value}
          onClose={() => setEditing(false)}
        />
      ) : (
        <button
          type="button"
          data-testid="habit-value"
          aria-label={`Ввести значение: ${label}, сейчас ${value}`}
          onClick={() => setEditing(true)}
          className="h-11 min-w-14 flex-1 truncate rounded-lg px-1 text-center tabular-nums hover:bg-muted"
        >
          <span className="text-base font-medium">{value}</span>
          {suffix && (
            <span className="text-sm text-muted-foreground"> {suffix}</span>
          )}
        </button>
      )}
      <Button
        variant="outline"
        size="icon"
        className={stepClass}
        aria-label={`Больше: ${label}`}
        disabled={value >= MAX_VALUE[item.habit.kind]}
        onClick={() => step(1)}
      >
        <Plus aria-hidden />
      </Button>
    </div>
  );
}

/** Enter or leaving the field saves, Escape does not. */
function ValueInput({
  item,
  day,
  label,
  value,
  onClose,
}: Props & { value: number; onClose: () => void }) {
  const { set } = useLogHabit(item, day);
  const [text, setText] = useState(value === 0 ? "" : String(value));
  // Closing removes the field, which may fire blur once more.
  const closed = useRef(false);
  const parsed = text.trim() === "" ? 0 : parseValue(item.habit.kind, text);

  function close(save: boolean) {
    if (closed.current) return;
    closed.current = true;
    if (save && parsed !== null) set(parsed);
    onClose();
  }

  return (
    <Input
      autoFocus
      inputMode="numeric"
      enterKeyHint="done"
      autoComplete="off"
      aria-label={`Значение: ${label}`}
      aria-invalid={parsed === null}
      className="min-w-14 flex-1 px-1 text-center"
      value={text}
      onFocus={(event) => event.target.select()}
      onChange={(event) => setText(event.target.value)}
      onBlur={() => close(true)}
      onKeyDown={(event) => {
        if (event.key === "Enter" && parsed !== null) close(true);
        if (event.key === "Escape") close(false);
      }}
    />
  );
}
