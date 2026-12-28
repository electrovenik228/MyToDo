import { z } from "zod";

/** 1 = Monday … 7 = Sunday. */
export const weekdaySchema = z.int().min(1).max(7);

export const recurrenceSchema = z.discriminatedUnion("freq", [
  z.object({ freq: z.literal("daily") }),
  // Monday to Friday.
  z.object({ freq: z.literal("weekdays") }),
  z.object({
    freq: z.literal("weekly"),
    days: z
      .array(weekdaySchema)
      .min(1, "Выберите хотя бы один день")
      .max(7)
      .transform((days) => [...new Set(days)].sort((a, b) => a - b)),
  }),
  z.object({
    freq: z.literal("monthly"),
    day_of_month: z.int().min(1).max(31),
  }),
]);
export type Recurrence = z.infer<typeof recurrenceSchema>;
export type RecurrenceFreq = Recurrence["freq"];

export const checklistItemSchema = z.object({
  id: z.string().min(1),
  text: z.string().trim().min(1).max(500),
  done: z.boolean(),
});
export type ChecklistItem = z.infer<typeof checklistItemSchema>;

export const checklistSchema = z.array(checklistItemSchema).max(100);

/** Reads checklist jsonb from the database; anything broken becomes an empty list. */
export function parseChecklist(value: unknown): ChecklistItem[] {
  const parsed = checklistSchema.safeParse(value);
  return parsed.success ? parsed.data : [];
}

/** Reads recurrence jsonb from task_series. */
export function parseRecurrence(value: unknown): Recurrence | null {
  const parsed = recurrenceSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export const TASK_STATUSES = ["todo", "in_progress", "done"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

const day = z.iso.date({ error: "Неверная дата" });
const time = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Время в формате 14:00");

/** Optional field from a form input: "" means empty. */
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (value === "" ? null : value), schema.nullable());

export const taskFormSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Нужно название")
      .max(300, "Не длиннее 300 символов"),
    notes: z.string().trim().max(5000, "Не длиннее 5000 символов"),
    project_id: optional(z.uuid()),
    due_date: optional(day),
    due_time: optional(time),
    duration_min: optional(
      z.coerce
        .number({ error: "Число минут" })
        .int("Целое число минут")
        .min(1, "Не меньше 1 минуты")
        .max(24 * 60, "Не больше суток"),
    ),
    priority: z.coerce.number().int().min(1).max(4),
    status: z.enum(TASK_STATUSES),
    checklist: checklistSchema,
    remind_time: optional(time),
    recurrence: recurrenceSchema.nullable(),
  })
  .superRefine((value, ctx) => {
    if (!value.due_date) {
      if (value.due_time) {
        ctx.addIssue({
          code: "custom",
          path: ["due_time"],
          message: "Время — только вместе с датой",
        });
      }
      if (value.remind_time) {
        ctx.addIssue({
          code: "custom",
          path: ["remind_time"],
          message: "Напоминание — только вместе с датой",
        });
      }
      if (value.recurrence) {
        ctx.addIssue({
          code: "custom",
          path: ["due_date"],
          message: "У повторяющейся задачи нужна дата",
        });
      }
    }
  });
export type TaskFormInput = z.input<typeof taskFormSchema>;
export type TaskFormData = z.output<typeof taskFormSchema>;

export const goalFormSchema = z
  .object({
    title: z.string().trim().min(1, "Нужно название").max(200),
    current_value: z.coerce
      .number({ error: "Нужно число" })
      .min(0, "Не меньше 0"),
    target_value: z.coerce
      .number({ error: "Нужно число" })
      .positive("Больше 0"),
    unit: z.string().trim().max(30),
  })
  .strict();
export type GoalFormInput = z.input<typeof goalFormSchema>;
export type GoalFormData = z.output<typeof goalFormSchema>;
