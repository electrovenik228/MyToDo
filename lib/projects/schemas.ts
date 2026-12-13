import { z } from "zod";
import { isValidBranch, parseGithubRepo } from "@/lib/github/repo";
import { parseMoney } from "@/lib/money";
import {
  PRIORITIES,
  PROJECT_COLORS,
  PROJECT_TYPES,
  type ProjectColor,
} from "./labels";

/** Only http(s): a link like "javascript:…" would run code on click. */
const httpUrl = z
  .string()
  // Chrome accepts spaces in a host name and escapes them, Node.js does not.
  .regex(/^\S+$/)
  .pipe(z.url({ protocol: /^https?$/, hostname: /^[^%]+\.[^%]+$/ }));

/** Adds the missing "https://" to a typed address. */
function withProtocol(value: string): string {
  return /^[a-z][a-z\d+.-]*:\/\//i.test(value) ? value : `https://${value}`;
}

export type ProjectLink = { title: string; url: string };

const linkSchema = z.object({ title: z.string(), url: httpUrl });

/** Reads the jsonb column; broken entries are skipped instead of breaking the page. */
export function parseLinks(value: unknown): ProjectLink[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    const parsed = linkSchema.safeParse(item);
    return parsed.success ? [parsed.data] : [];
  });
}

/** The column is free text: an unknown name means no color. */
export function parseColor(value: unknown): ProjectColor | null {
  return z.enum(PROJECT_COLORS).nullable().catch(null).parse(value);
}

/** "дизайн, #сайт, дизайн" → ["дизайн", "сайт"] */
export function parseTags(value: string): string[] {
  const tags = value
    .split(",")
    .map((tag) => tag.trim().replace(/^#/, "").trim().toLowerCase())
    .filter(Boolean);
  return [...new Set(tags)];
}

const optionalText = z
  .string()
  .trim()
  .transform((value) => value || null);

/** The same schema checks the form and produces the row to save. */
export const projectFormSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Напиши название")
      .max(200, "Слишком длинное название"),
    type: z.enum(PROJECT_TYPES),
    client: optionalText,
    summary: optionalText,
    description_md: optionalText,
    priority: z.enum(PRIORITIES),
    deadline: z.union([
      z.literal("").transform(() => null),
      z.iso.date("Проверь дату"),
    ]),
    budget: z.string().transform((value, ctx) => {
      if (!value.trim()) return null;
      const amount = parseMoney(value);
      if (amount === null) {
        ctx.addIssue({ code: "custom", message: "Целое число больше нуля" });
        return z.NEVER;
      }
      return amount;
    }),
    color: z.enum(PROJECT_COLORS).nullable(),
    tags: z.string().transform(parseTags),
    links: z
      .array(
        z
          .object({
            title: z.string().trim(),
            url: z
              .string()
              .trim()
              .transform((url) => url && withProtocol(url)),
          })
          .superRefine(({ title, url }, ctx) => {
            // An empty row is the same as a deleted one.
            if (!title && !url) return;
            if (!httpUrl.safeParse(url).success) {
              ctx.addIssue({
                code: "custom",
                path: ["url"],
                message: "Проверь ссылку",
              });
            }
          }),
      )
      .transform((links) => links.filter(({ url }) => url)),
    github_repo: z.string().transform((value, ctx) => {
      if (!value.trim()) return null;
      const repo = parseGithubRepo(value);
      if (!repo) {
        ctx.addIssue({
          code: "custom",
          message: "Нужна ссылка или owner/name",
        });
        return z.NEVER;
      }
      return repo;
    }),
    github_branch: optionalText.refine(
      (branch) => branch === null || isValidBranch(branch),
      "Проверь название ветки",
    ),
  })
  // A branch means nothing without a repository.
  .transform((values) =>
    values.github_repo ? values : { ...values, github_branch: null },
  );

export type ProjectFormInput = z.input<typeof projectFormSchema>;
export type ProjectFormData = z.output<typeof projectFormSchema>;
