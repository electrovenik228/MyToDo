"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useId } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { Field, FieldError } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { WeekdayPicker } from "@/components/weekday-picker";
import { shortTime } from "@/lib/dates";
import { formatSchedule, ICONS, KIND_LABELS } from "@/lib/habits/labels";
import { useSaveHabit } from "@/lib/habits/mutations";
import type { Habit } from "@/lib/habits/queries";
import {
  EVERY_DAY,
  HABIT_KINDS,
  habitFormSchema,
  type HabitFormData,
  type HabitFormInput,
} from "@/lib/habits/schemas";

const toInput = (habit?: Habit): HabitFormInput => ({
  title: habit?.title ?? "",
  icon: habit?.icon ?? "",
  kind: habit?.kind ?? "boolean",
  target_min: habit?.target_min ?? 1,
  target_max: habit?.target_max ?? "",
  unit: habit?.unit ?? "",
  schedule_days: habit?.schedule_days ?? EVERY_DAY,
  remind_time: habit?.remind_time ? shortTime(habit.remind_time) : "",
});

/** Full screen on a phone, so the save button stays above the keyboard. */
export function HabitFormDialog({
  habit,
  open,
  onOpenChange,
}: {
  habit?: Habit;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const formId = useId();
  const save = useSaveHabit();
  const pending = save.isPending;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (next || !pending) && onOpenChange(next)}
    >
      <DialogContent
        showCloseButton={false}
        className="inset-0 flex max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none p-0 pt-[env(safe-area-inset-top)] sm:max-w-none md:inset-auto md:top-1/2 md:left-1/2 md:max-h-[90dvh] md:max-w-lg md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-xl"
      >
        <header className="flex items-center gap-2 border-b px-2 py-2">
          <DialogClose
            disabled={pending}
            render={<Button variant="ghost" className="h-11 px-3" />}
          >
            Отмена
          </DialogClose>
          <div className="min-w-0 flex-1 text-center">
            <DialogTitle className="truncate">
              {habit ? "Привычка" : "Новая привычка"}
            </DialogTitle>
            <DialogDescription className="sr-only">
              Название, цель на день и расписание
            </DialogDescription>
          </div>
          <Button
            type="submit"
            form={formId}
            disabled={pending}
            className="h-11 px-3"
          >
            {pending ? "Сохраняю…" : "Сохранить"}
          </Button>
        </header>
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <HabitForm
            id={formId}
            habit={habit}
            onSubmit={(values) => {
              if (pending) return;
              save.mutate(
                { id: habit?.id, values },
                { onSuccess: () => onOpenChange(false) },
              );
            }}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}

function HabitForm({
  id,
  habit,
  onSubmit,
}: {
  id: string;
  habit?: Habit;
  onSubmit: (values: HabitFormData) => void;
}) {
  const {
    register,
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<HabitFormInput, unknown, HabitFormData>({
    resolver: zodResolver(habitFormSchema),
    defaultValues: toInput(habit),
  });
  const kind = useWatch({ control, name: "kind" });

  function changeKind(next: HabitFormInput["kind"]) {
    setValue("kind", next);
    setValue("target_min", { boolean: 1, count: 10, duration: 30 }[next]);
    setValue("target_max", "");
    setValue("unit", next === "count" ? "раз" : "");
  }

  return (
    <form
      id={id}
      noValidate
      className="flex flex-col gap-5"
      onSubmit={handleSubmit(onSubmit)}
    >
      <Field label="Название" error={errors.title?.message}>
        {(props) => (
          <Input
            {...props}
            {...register("title")}
            autoFocus={!habit}
            autoComplete="off"
            enterKeyHint="done"
          />
        )}
      </Field>

      <fieldset>
        <legend className="mb-2 text-sm leading-none font-medium">Тип</legend>
        <div className="grid grid-cols-3 gap-1">
          {HABIT_KINDS.map((value) => (
            <Button
              key={value}
              type="button"
              variant={value === kind ? "default" : "outline"}
              aria-pressed={value === kind}
              disabled={!!habit && value !== kind}
              className="h-11 px-1"
              onClick={() => value !== kind && changeKind(value)}
            >
              {KIND_LABELS[value]}
            </Button>
          ))}
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          {habit
            ? "Тип не меняется. Нужен другой — убери привычку в архив и создай новую."
            : "Потом тип не поменять."}
        </p>
      </fieldset>

      {kind === "count" && (
        <div className="grid grid-cols-2 gap-4">
          <Field label="Цель на день" error={errors.target_min?.message}>
            {(props) => (
              <Input
                {...props}
                {...register("target_min")}
                inputMode="numeric"
                autoComplete="off"
              />
            )}
          </Field>
          <Field label="Единица" error={errors.unit?.message}>
            {(props) => (
              <Input
                {...props}
                {...register("unit")}
                autoComplete="off"
                placeholder="раз"
              />
            )}
          </Field>
        </div>
      )}
      {kind === "duration" && (
        <div className="grid grid-cols-2 gap-4">
          <Field label="От, мин" error={errors.target_min?.message}>
            {(props) => (
              <Input
                {...props}
                {...register("target_min")}
                inputMode="numeric"
                autoComplete="off"
              />
            )}
          </Field>
          <Field label="До, мин" error={errors.target_max?.message}>
            {(props) => (
              <Input
                {...props}
                {...register("target_max")}
                inputMode="numeric"
                autoComplete="off"
                placeholder="не важно"
              />
            )}
          </Field>
        </div>
      )}

      <Controller
        control={control}
        name="schedule_days"
        render={({ field }) => (
          <fieldset>
            <legend className="mb-2 text-sm leading-none font-medium">
              Расписание: {formatSchedule(field.value)}
            </legend>
            <WeekdayPicker days={field.value} onChange={field.onChange} />
            {errors.schedule_days?.message && (
              <FieldError id={`${id}-days`}>
                {errors.schedule_days.message}
              </FieldError>
            )}
          </fieldset>
        )}
      />

      <Field label="Напомнить в" error={errors.remind_time?.message}>
        {(props) => (
          <Input
            {...props}
            {...register("remind_time")}
            type="time"
            className="appearance-none text-left"
          />
        )}
      </Field>

      <Controller
        control={control}
        name="icon"
        render={({ field }) => (
          <fieldset>
            <legend className="mb-2 text-sm leading-none font-medium">
              Иконка
            </legend>
            <div className="grid grid-cols-6 gap-1 sm:grid-cols-8">
              {ICONS.map((icon) => {
                const on = field.value === icon;
                return (
                  <Button
                    key={icon}
                    type="button"
                    variant="outline"
                    aria-label={`Иконка ${icon}`}
                    aria-pressed={on}
                    className="h-11 px-0 text-xl aria-pressed:border-brand aria-pressed:ring-2 aria-pressed:ring-brand"
                    onClick={() => field.onChange(on ? "" : icon)}
                  >
                    {icon}
                  </Button>
                );
              })}
            </div>
          </fieldset>
        )}
      />

      {habit && (
        <p className="text-sm text-muted-foreground">
          Новая цель и расписание действуют с сегодняшнего дня. Прошлые дни и
          серии не изменятся.
        </p>
      )}
    </form>
  );
}
