"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Plus, X } from "lucide-react";
import {
  Controller,
  useFieldArray,
  useForm,
  type UseFormSetValue,
} from "react-hook-form";
import { Field } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { shortTime, timeOf, today, weekday, WEEKDAY_SHORT } from "@/lib/dates";
import { useProjects } from "@/lib/projects/queries";
import { activeRecurrence, type Task } from "@/lib/tasks/queries";
import { firstOnOrAfter } from "@/lib/tasks/recurrence";
import {
  parseChecklist,
  taskFormSchema,
  type Recurrence,
  type TaskFormData,
  type TaskFormInput,
} from "@/lib/tasks/schemas";
import { cn } from "@/lib/utils";

const STATUS_LABELS = {
  todo: "К выполнению",
  in_progress: "В работе",
  done: "Готово",
} as const;

const PRIORITY_OPTIONS = [
  [1, "P1 — срочно"],
  [2, "P2 — важно"],
  [3, "P3"],
  [4, "P4 — обычная"],
] as const;

function toInput(task?: Task, initial?: Partial<TaskFormData>): TaskFormInput {
  if (!task) {
    return {
      title: initial?.title ?? "",
      notes: initial?.notes ?? "",
      project_id: initial?.project_id ?? "",
      due_date: initial?.due_date ?? "",
      due_time: initial?.due_time ?? "",
      duration_min: initial?.duration_min ?? "",
      priority: initial?.priority ?? 4,
      status: initial?.status ?? "todo",
      checklist: initial?.checklist ?? [],
      remind_time: initial?.remind_time ?? "",
      recurrence: initial?.recurrence ?? null,
    };
  }
  return {
    title: task.title,
    notes: task.notes ?? "",
    project_id: task.project_id ?? "",
    due_date: task.due_date ?? "",
    due_time: task.due_time ? shortTime(task.due_time) : "",
    duration_min: task.duration_min ?? "",
    priority: task.priority,
    status: task.status,
    checklist: parseChecklist(task.checklist),
    remind_time: task.remind_at ? timeOf(task.remind_at) : "",
    recurrence: activeRecurrence(task),
  };
}

type TaskFormProps = {
  id: string;
  task?: Task;
  initial?: Partial<TaskFormData>;
  onSubmit: (values: TaskFormData) => void;
};

export function TaskForm({ id, task, initial, onSubmit }: TaskFormProps) {
  const {
    register,
    control,
    handleSubmit,
    getValues,
    setValue,
    formState: { errors },
  } = useForm<TaskFormInput, unknown, TaskFormData>({
    resolver: zodResolver(taskFormSchema),
    defaultValues: toInput(task, initial),
  });
  const checklist = useFieldArray({ control, name: "checklist" });
  const { data: projects } = useProjects();
  const currentProject = task?.project_id ?? initial?.project_id;
  const projectOptions = (projects ?? []).filter(
    (project) => project.status !== "archived" || project.id === currentProject,
  );

  return (
    <form
      id={id}
      noValidate
      className="flex flex-col gap-4"
      onSubmit={handleSubmit(onSubmit)}
    >
      <Field label="Название" error={errors.title?.message}>
        {(props) => (
          <Input
            {...props}
            {...register("title")}
            autoFocus={!task}
            autoComplete="off"
            enterKeyHint="done"
          />
        )}
      </Field>

      <div className="grid grid-cols-2 gap-4">
        <Field label="Дата" error={errors.due_date?.message}>
          {(props) => (
            <Input
              {...props}
              {...register("due_date")}
              type="date"
              className="appearance-none text-left"
            />
          )}
        </Field>
        <Field label="Время" error={errors.due_time?.message}>
          {(props) => (
            <Input
              {...props}
              {...register("due_time")}
              type="time"
              className="appearance-none text-left"
            />
          )}
        </Field>
      </div>

      <Controller
        control={control}
        name="recurrence"
        render={({ field }) => (
          <RecurrenceField
            value={(field.value as Recurrence | null) ?? null}
            onChange={(rule) => {
              field.onChange(rule);
              fillDateFor(rule, getValues("due_date"), setValue);
            }}
          />
        )}
      />

      <div className="grid grid-cols-2 gap-4">
        <Field label="Приоритет">
          {(props) => (
            <NativeSelect
              {...props}
              {...register("priority")}
              className="w-full"
            >
              {PRIORITY_OPTIONS.map(([value, label]) => (
                <NativeSelectOption key={value} value={value}>
                  {label}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </Field>
        <Field label="Статус">
          {(props) => (
            <NativeSelect {...props} {...register("status")} className="w-full">
              {Object.entries(STATUS_LABELS).map(([value, label]) => (
                <NativeSelectOption key={value} value={value}>
                  {label}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </Field>
      </div>

      <Field label="Проект">
        {(props) => (
          <NativeSelect
            {...props}
            {...register("project_id")}
            className="w-full"
          >
            <NativeSelectOption value="">Без проекта</NativeSelectOption>
            {projectOptions.map((project) => (
              <NativeSelectOption key={project.id} value={project.id}>
                {project.title}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        )}
      </Field>

      <div className="grid grid-cols-2 gap-4">
        <Field label="Длительность, мин" error={errors.duration_min?.message}>
          {(props) => (
            <Input
              {...props}
              {...register("duration_min")}
              inputMode="numeric"
              autoComplete="off"
              placeholder="30"
            />
          )}
        </Field>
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
      </div>

      <Field label="Заметки">
        {(props) => (
          <Textarea {...props} {...register("notes")} className="min-h-20" />
        )}
      </Field>

      <fieldset className="flex flex-col gap-1">
        <legend className="mb-2 text-sm leading-none font-medium">
          Чеклист
        </legend>
        {checklist.fields.map((item, index) => (
          <div key={item.id} className="flex items-center gap-1">
            <Controller
              control={control}
              name={`checklist.${index}.done`}
              render={({ field }) => (
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={field.value === true}
                  aria-label={`Пункт ${index + 1} выполнен`}
                  onClick={() => field.onChange(field.value !== true)}
                  className="flex size-11 shrink-0 items-center justify-center"
                >
                  <span
                    className={cn(
                      "flex size-5 items-center justify-center rounded border-2 border-muted-foreground",
                      field.value === true &&
                        "border-brand bg-brand text-background",
                    )}
                  >
                    {field.value === true && (
                      <Check className="size-3.5" strokeWidth={3} />
                    )}
                  </span>
                </button>
              )}
            />
            <Input
              {...register(`checklist.${index}.text`)}
              aria-label={`Пункт ${index + 1}`}
              aria-invalid={!!errors.checklist?.[index]?.text}
              autoComplete="off"
              className="h-11 flex-1"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-11"
              aria-label={`Убрать пункт ${index + 1}`}
              onClick={() => checklist.remove(index)}
            >
              <X aria-hidden />
            </Button>
          </div>
        ))}
        <Button
          type="button"
          variant="outline"
          className="mt-1 h-11"
          onClick={() =>
            checklist.append({
              id: crypto.randomUUID(),
              text: "",
              done: false,
            })
          }
        >
          <Plus aria-hidden />
          Добавить пункт
        </Button>
      </fieldset>
    </form>
  );
}

/** A repeating task needs a date: the first day of the rule from today. */
function fillDateFor(
  rule: Recurrence | null,
  date: unknown,
  setValue: UseFormSetValue<TaskFormInput>,
) {
  if (rule && !date) setValue("due_date", firstOnOrAfter(rule, today()));
}

type Freq = Recurrence["freq"] | "none";

const FREQ_LABELS: Record<Freq, string> = {
  none: "Не повторять",
  daily: "Каждый день",
  weekdays: "По будням",
  weekly: "По дням недели",
  monthly: "Каждый месяц",
};

function RecurrenceField({
  value,
  onChange,
}: {
  value: Recurrence | null;
  onChange: (rule: Recurrence | null) => void;
}) {
  const freq: Freq = value?.freq ?? "none";

  function changeFreq(next: Freq) {
    const now = today();
    switch (next) {
      case "none":
        return onChange(null);
      case "daily":
      case "weekdays":
        return onChange({ freq: next });
      case "weekly":
        return onChange({ freq: "weekly", days: [weekday(now)] });
      case "monthly":
        return onChange({
          freq: "monthly",
          day_of_month: Number(now.slice(8, 10)),
        });
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <Field label="Повтор">
        {(props) => (
          <NativeSelect
            {...props}
            value={freq}
            onChange={(event) => changeFreq(event.target.value as Freq)}
            className="w-full"
          >
            {Object.entries(FREQ_LABELS).map(([key, label]) => (
              <NativeSelectOption key={key} value={key}>
                {label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        )}
      </Field>
      {value?.freq === "weekly" && (
        <div
          role="group"
          aria-label="Дни недели"
          className="grid grid-cols-7 gap-1"
        >
          {WEEKDAY_SHORT.map((label, index) => {
            const day = index + 1;
            const on = value.days.includes(day);
            return (
              <Button
                key={label}
                type="button"
                variant={on ? "default" : "outline"}
                aria-pressed={on}
                className="h-11 px-0"
                onClick={() => {
                  const days = on
                    ? value.days.filter((d) => d !== day)
                    : [...value.days, day].sort((a, b) => a - b);
                  // At least one day stays on.
                  if (days.length > 0) onChange({ freq: "weekly", days });
                }}
              >
                {label}
              </Button>
            );
          })}
        </div>
      )}
      {value?.freq === "monthly" && (
        <Field label="Число месяца">
          {(props) => (
            <NativeSelect
              {...props}
              value={value.day_of_month}
              onChange={(event) =>
                onChange({
                  freq: "monthly",
                  day_of_month: Number(event.target.value),
                })
              }
              className="w-full"
            >
              {Array.from({ length: 31 }, (_, i) => i + 1).map((day) => (
                <NativeSelectOption key={day} value={day}>
                  {day === 31 ? "31 (или последний день)" : day}
                  {day === 29 || day === 30 ? " (или последний день)" : ""}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </Field>
      )}
    </div>
  );
}
