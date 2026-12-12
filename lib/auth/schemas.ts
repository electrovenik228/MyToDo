import { z } from "zod";

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Проверь адрес почты"));

export const codeSchema = z
  .string()
  .transform((value) => value.replace(/\s/g, ""))
  .pipe(z.string().regex(/^\d{6}$/, "Код — 6 цифр из письма"));

/** Query of /auth/callback: our email template sends token_hash, the default one sends code. */
export const callbackSchema = z.union([
  z.object({ token_hash: z.string().min(1), type: z.literal("email") }),
  z.object({ code: z.string().min(1) }),
]);

export const LOGIN_ERRORS = {
  not_allowed: "Этому адресу вход закрыт.",
  bad_link: "Ссылка не сработала: она устарела или уже использована.",
} as const;

export const loginErrorSchema = z
  .enum(["not_allowed", "bad_link"])
  .optional()
  .catch(undefined);
