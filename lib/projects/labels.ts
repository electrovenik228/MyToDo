import type { Enums } from "@/lib/database.types";

export type ProjectStatus = Enums<"project_status">;
export type ProjectType = Enums<"project_type">;
export type ProjectPriority = Enums<"project_priority">;

/** Columns of the board, left to right. The archive is a separate screen. */
export const BOARD_STATUSES = [
  "idea",
  "potential",
  "in_progress",
  "paused",
  "done",
] as const satisfies readonly ProjectStatus[];
export type BoardStatus = (typeof BOARD_STATUSES)[number];

export const STATUS_LABELS: Record<ProjectStatus, string> = {
  idea: "Идеи",
  potential: "Потенциальные",
  in_progress: "В процессе",
  paused: "На паузе",
  done: "Готово",
  archived: "Архив",
};

export const PROJECT_TYPES = [
  "client",
  "own",
  "study",
  "course",
  "content",
] as const satisfies readonly ProjectType[];

export const TYPE_LABELS: Record<ProjectType, string> = {
  client: "Клиентский",
  own: "Свой продукт",
  study: "Учёба",
  course: "Курс",
  content: "Контент",
};

export const PRIORITIES = [
  "low",
  "medium",
  "high",
] as const satisfies readonly ProjectPriority[];

export const PRIORITY_LABELS: Record<ProjectPriority, string> = {
  low: "Низкий",
  medium: "Средний",
  high: "Высокий",
};

/** The database stores the name; the shade is picked here. */
export const PROJECT_COLORS = [
  "gray",
  "red",
  "orange",
  "yellow",
  "green",
  "teal",
  "blue",
  "purple",
  "pink",
] as const;
export type ProjectColor = (typeof PROJECT_COLORS)[number];

export const COLOR_LABELS: Record<ProjectColor, string> = {
  gray: "Серый",
  red: "Красный",
  orange: "Оранжевый",
  yellow: "Жёлтый",
  green: "Зелёный",
  teal: "Бирюзовый",
  blue: "Синий",
  purple: "Фиолетовый",
  pink: "Розовый",
};

export const COLOR_CLASSES: Record<ProjectColor, string> = {
  gray: "bg-neutral-400",
  red: "bg-red-500",
  orange: "bg-orange-500",
  yellow: "bg-yellow-500",
  green: "bg-green-500",
  teal: "bg-teal-500",
  blue: "bg-blue-500",
  purple: "bg-purple-500",
  pink: "bg-pink-500",
};

export function isBoardStatus(status: string): status is BoardStatus {
  return BOARD_STATUSES.some((item) => item === status);
}
