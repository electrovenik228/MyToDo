"use server";

import { z } from "zod";
import { isAllowedEmail } from "@/lib/auth/allowed-email";
import { getGithubEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { createGithubApi, GithubError } from "./api";
import { GITHUB_ERROR_TEXT, isValidBranch, parseGithubRepo } from "./repo";
import {
  ensureWebhook,
  reconcileWebhooks,
  rememberWebhook,
  setHookMissing,
  syncProject,
  type WebhookSettings,
} from "./sync";
import { webhookTarget } from "./target";

/** The signed-in owner acting through RLS; throws for anyone else. */
async function signedIn() {
  const db = await createClient();
  const { data } = await db.auth.getClaims();
  const claims = data?.claims;
  if (!claims || !isAllowedEmail(claims.email))
    throw new Error("Not signed in");
  return { db, userId: claims.sub };
}

function webhookSettings(): WebhookSettings {
  const { appUrl, webhookSecret } = getGithubEnv();
  return { target: webhookTarget(appUrl), secret: webhookSecret };
}

const checkSchema = z.object({
  repo: z.string().transform((value, ctx) => {
    const repo = parseGithubRepo(value);
    if (!repo) {
      ctx.addIssue({ code: "custom" });
      return z.NEVER;
    }
    return repo;
  }),
  branch: z.string().refine(isValidBranch).nullable(),
});

export type CheckResult =
  | { ok: true; repo: string }
  | { ok: false; field: "github_repo" | "github_branch"; message: string };

/** Before saving: is the repository (and branch) there for our token? */
export async function checkGithubRepo(input: unknown): Promise<CheckResult> {
  await signedIn();
  const parsed = checkSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      field: "github_repo",
      message: "Нужна ссылка или owner/name",
    };
  }
  const { repo, branch } = parsed.data;
  const api = createGithubApi();
  try {
    const info = await api.getRepo(repo);
    await api.listCommits(info.fullName, branch, 1);
    // GitHub's own spelling, so webhooks find the project without surprises.
    return { ok: true, repo: info.fullName };
  } catch (error) {
    const code = error instanceof GithubError ? error.code : "unknown";
    if (code === "branch_not_found") {
      return {
        ok: false,
        field: "github_branch",
        message: `Ветки «${branch}» нет в репозитории`,
      };
    }
    return {
      ok: false,
      field: "github_repo",
      message: GITHUB_ERROR_TEXT[code],
    };
  }
}

const idSchema = z.object({ id: z.uuid() });

export type ConnectResult = {
  error: keyof typeof GITHUB_ERROR_TEXT | null;
  /** null: no repository, or GitHub did not answer, so webhooks were not checked. */
  hook: "ok" | "manual" | "skipped" | null;
};

/**
 * After saving and for «Обновить»: fetches commits, makes sure the webhook exists
 * and deletes webhooks no project needs any more.
 */
export async function connectProjectGithub(
  input: unknown,
): Promise<ConnectResult> {
  const { db, userId } = await signedIn();
  const { id } = idSchema.parse(input);
  const { data: project } = await db
    .from("projects")
    .select("id, user_id, github_repo, github_branch")
    .eq("id", id)
    .single()
    .throwOnError();

  const api = createGithubApi();
  const settings = webhookSettings();
  const error = await syncProject(db, api, project);

  let hook: ConnectResult["hook"] = null;
  if (project.github_repo && !error) {
    const result = await ensureWebhook(api, settings, project.github_repo);
    if (result.result === "ok" && result.createdId !== null) {
      await rememberWebhook(db, userId, project.github_repo, result.createdId);
    }
    await setHookMissing(
      db,
      userId,
      project.github_repo,
      result.result !== "ok",
    );
    hook = result.result;
  }
  await cleanUp(db, userId, settings);
  return { error, hook };
}

/** After a project is deleted: its repository may not need a webhook any more. */
export async function removeUnusedGithubHooks(): Promise<void> {
  const { db, userId } = await signedIn();
  await cleanUp(db, userId, webhookSettings());
}

async function cleanUp(
  db: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  settings: WebhookSettings,
) {
  try {
    await reconcileWebhooks(db, createGithubApi(), settings, userId);
  } catch {
    // Never fails a save: the next save tries again.
    console.error("[github] could not clean up webhooks");
  }
}
