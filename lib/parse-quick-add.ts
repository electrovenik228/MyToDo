import { addDays, isValidDay, today, weekday } from "@/lib/dates";

/**
 * One-line task entry (FR-T-04): «Созвон с клиентом завтра 14:00 #site !1».
 *
 * - Date: сегодня, завтра, послезавтра; a weekday (пн, пятница, в пятницу, во
 *   вторник) — the nearest one, today included; 15.12 — the nearest 15 December,
 *   15.12.2026 — exactly that day.
 * - Time: 14:00, 9:30 or «в 14», «в 9:30». A time without a date means today.
 * - Project: #name, matched by title: same title, then a title that starts with the
 *   name, then one that contains it. Case, spaces, dashes and ё/е do not matter.
 * - Priority: !1 … !4.
 *
 * The first match of each kind wins; anything not understood stays in the title.
 * All days are calendar days in Bishkek (lib/dates.ts).
 */

export type QuickAddProject = { id: string; title: string };

export type QuickAddResult = {
  title: string;
  dueDate: string | null;
  dueTime: string | null;
  priority: 1 | 2 | 3 | 4 | null;
  project: QuickAddProject | null;
  /** «#name» that matched no project; the text stays in the title. */
  unknownProject: string | null;
};

type Options = {
  projects?: readonly QuickAddProject[];
  now?: Date;
};

const RELATIVE: Record<string, number> = {
  сегодня: 0,
  завтра: 1,
  послезавтра: 2,
};

// Forms usable on their own. The accusative («в пятницу») needs the preposition,
// so that «настроить среду» stays a title.
const WEEKDAY_ALONE: Record<string, number> = {
  пн: 1,
  понедельник: 1,
  вт: 2,
  вторник: 2,
  ср: 3,
  среда: 3,
  чт: 4,
  четверг: 4,
  пт: 5,
  пятница: 5,
  сб: 6,
  суббота: 6,
  вс: 7,
  воскресенье: 7,
};
const WEEKDAY_AFTER_V: Record<string, number> = {
  ...WEEKDAY_ALONE,
  среду: 3,
  пятницу: 5,
  субботу: 6,
};

const DATE_RE = /^(\d{1,2})\.(\d{1,2})(?:\.(\d{4}))?$/;
const TIME_RE = /^([01]?\d|2[0-3]):([0-5]\d)$/;
const HOUR_RE = /^([01]?\d|2[0-3])(?::([0-5]\d))?$/;
const PRIORITY_RE = /^!([1-4])$/;

const pad = (value: number | string) => String(value).padStart(2, "0");

/** Lowercase, ё → е, letters and digits only. */
export function normalizeTitle(text: string): string {
  return text
    .toLowerCase()
    .replaceAll("ё", "е")
    .replace(/[^\p{L}\p{N}]/gu, "");
}

/** Best project for «#name», or null. Ties go to the shorter title. */
export function matchProject(
  query: string,
  projects: readonly QuickAddProject[],
): QuickAddProject | null {
  const needle = normalizeTitle(query);
  if (!needle) return null;
  const candidates = projects.map((project) => ({
    project,
    key: normalizeTitle(project.title),
  }));
  const pick = (test: (key: string) => boolean) =>
    candidates
      .filter(({ key }) => test(key))
      .sort(
        (a, b) =>
          a.key.length - b.key.length ||
          a.project.title.localeCompare(b.project.title, "ru"),
      )[0]?.project ?? null;
  return (
    pick((key) => key === needle) ??
    pick((key) => key.startsWith(needle)) ??
    pick((key) => key.includes(needle))
  );
}

/** The nearest day with this weekday, today included. */
function nearestWeekday(target: number, from: string): string {
  return addDays(from, (target - weekday(from) + 7) % 7);
}

/** «15.12» → the nearest such day; «15.12.2026» → exactly it; null if no such day. */
function parseDate(match: RegExpExecArray, from: string): string | null {
  const [, d, m, y] = match;
  if (y) {
    const day = `${y}-${pad(m!)}-${pad(d!)}`;
    return isValidDay(day) ? day : null;
  }
  const year = Number(from.slice(0, 4));
  for (const candidateYear of [year, year + 1]) {
    const day = `${candidateYear}-${pad(m!)}-${pad(d!)}`;
    // 29.02 in a common year: try the next one.
    if (isValidDay(day) && day >= from) return day;
  }
  // 29.02 with no leap year in reach is not a date.
  return null;
}

export function parseQuickAdd(
  input: string,
  { projects = [], now = new Date() }: Options = {},
): QuickAddResult {
  const from = today(now);
  const words = input.trim().split(/\s+/).filter(Boolean);
  const kept: string[] = [];
  const result: QuickAddResult = {
    title: "",
    dueDate: null,
    dueTime: null,
    priority: null,
    project: null,
    unknownProject: null,
  };

  for (let i = 0; i < words.length; i++) {
    const word = words[i]!;
    const lower = word.toLowerCase().replaceAll("ё", "е");
    const next = words[i + 1]?.toLowerCase().replaceAll("ё", "е");

    if (result.dueDate === null) {
      if (lower in RELATIVE) {
        result.dueDate = addDays(from, RELATIVE[lower]!);
        continue;
      }
      if (lower in WEEKDAY_ALONE) {
        result.dueDate = nearestWeekday(WEEKDAY_ALONE[lower]!, from);
        continue;
      }
      if (
        (lower === "в" || lower === "во") &&
        next &&
        next in WEEKDAY_AFTER_V
      ) {
        result.dueDate = nearestWeekday(WEEKDAY_AFTER_V[next]!, from);
        i++;
        continue;
      }
      const date = DATE_RE.exec(lower);
      if (date) {
        const day = parseDate(date, from);
        if (day) {
          result.dueDate = day;
          continue;
        }
      }
    }

    if (result.dueTime === null) {
      const time = TIME_RE.exec(lower);
      if (time) {
        result.dueTime = `${pad(time[1]!)}:${time[2]}`;
        continue;
      }
      if (lower === "в" && next) {
        const hour = HOUR_RE.exec(next);
        if (hour) {
          result.dueTime = `${pad(hour[1]!)}:${hour[2] ?? "00"}`;
          i++;
          continue;
        }
      }
    }

    if (result.priority === null) {
      const priority = PRIORITY_RE.exec(lower);
      if (priority) {
        result.priority = Number(priority[1]) as 1 | 2 | 3 | 4;
        continue;
      }
    }

    if (
      result.project === null &&
      result.unknownProject === null &&
      word.startsWith("#") &&
      word.length > 1
    ) {
      const project = matchProject(word.slice(1), projects);
      if (project) {
        result.project = project;
        continue;
      }
      result.unknownProject = word.slice(1);
    }

    kept.push(word);
  }

  if (result.dueTime !== null && result.dueDate === null) {
    result.dueDate = from;
  }
  result.title = kept.join(" ");
  return result;
}
