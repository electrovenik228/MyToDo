import { z } from "zod";
import { weekdaySchema } from "@/lib/tasks/schemas";

export const HABIT_KINDS = ["boolean", "count", "duration"] as const;
export type HabitKind = (typeof HABIT_KINDS)[number];

export const EVERY_DAY = [1, 2, 3, 4, 5, 6, 7];

/** The largest value of one day: a day has 1440 minutes. */
export const MAX_VALUE: Record<HabitKind, number> = {
  boolean: 1,
  count: 100_000,
  duration: 24 * 60,
};

/** What − and + change. */
export const STEP: Record<HabitKind, number> = {
  boolean: 1,
  count: 1,
  duration: 15,
};

const day = z.iso.date();

const versionSchema = z.object({
  effective_from: day,
  target_min: z.int().positive(),
  target_max: z.int().positive().nullable(),
  // Empty while the habit is archived.
  schedule_days: z.array(weekdaySchema),
});

/** A row of habit_history: every rule and every logged day of one habit. */
export const historySchema = z.object({
  habit_id: z.uuid(),
  created_on: day,
  /** From the oldest to the newest. */
  versions: z.array(versionSchema).min(1),
  /** Day → value, without zeros. */
  logs: z.record(day, z.int().positive()),
});
export type HabitHistory = z.infer<typeof historySchema>;
export type HabitVersion = HabitHistory["versions"][number];

/** A value typed by hand: a whole number the kind allows. */
export function parseValue(kind: HabitKind, text: string): number | null {
  const parsed = z
    .string()
    .trim()
    .regex(/^\d{1,6}$/)
    .transform(Number)
    .pipe(z.number().max(MAX_VALUE[kind]))
    .safeParse(text);
  return parsed.success ? parsed.data : null;
}

const time = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Время в формате 14:00");
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (value === "" ? null : value), schema.nullable());
const target = z.coerce
  .number({ error: "Нужно число" })
  .int("Целое число")
  .min(1, "Не меньше 1");

export const habitFormSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Нужно название")
      .max(100, "Не длиннее 100 символов"),
    icon: optional(z.string().max(16)),
    kind: z.enum(HABIT_KINDS),
    target_min: target,
    target_max: optional(target),
    unit: z.string().trim().max(20, "Не длиннее 20 символов"),
    schedule_days: z
      .array(weekdaySchema)
      .min(1, "Выбери хотя бы один день")
      .transform((days) => [...new Set(days)].sort((a, b) => a - b)),
    remind_time: optional(time),
  })
  .superRefine((value, ctx) => {
    if (value.kind === "boolean") return;
    const max = MAX_VALUE[value.kind];
    const issue = (path: "target_min" | "target_max", message: string) =>
      ctx.addIssue({ code: "custom", path: [path], message });
    if (value.target_min > max) issue("target_min", `Не больше ${max}`);
    if (value.kind === "duration" && value.target_max !== null) {
      if (value.target_max > max) issue("target_max", `Не больше ${max}`);
      else if (value.target_max < value.target_min) {
        issue("target_max", "Не меньше нижней границы");
      }
    }
  })
  // Fields hidden for the chosen kind must not reach the database.
  .transform((value) => ({
    ...value,
    target_min: value.kind === "boolean" ? 1 : value.target_min,
    target_max: value.kind === "duration" ? value.target_max : null,
    unit: value.kind === "count" ? value.unit || null : null,
  }));
export type HabitFormInput = z.input<typeof habitFormSchema>;
export type HabitFormData = z.output<typeof habitFormSchema>;

/** Offered by a button while there are no habits at all. */
export const EXAMPLE_HABITS: readonly HabitFormData[] = [
  {
    title: "Отжимания",
    icon: "💪",
    kind: "count",
    target_min: 10,
    target_max: null,
    unit: "раз",
    schedule_days: EVERY_DAY,
    remind_time: null,
  },
  {
    title: "Английский",
    icon: "📖",
    kind: "duration",
    target_min: 60,
    target_max: 120,
    unit: null,
    schedule_days: EVERY_DAY,
    remind_time: null,
  },
];
