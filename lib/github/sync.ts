// Server only: talks to GitHub with the token and writes with the given client.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Tables } from "@/lib/database.types";
import { createAdminClient } from "@/lib/supabase/admin";
import { createGithubApi, GithubError, type GithubApi } from "./api";
import { sameRepo, type GithubErrorCode } from "./repo";
import type { PushCommit } from "./webhook";

type Db = SupabaseClient<Database>;
export type GithubProject = Pick<
  Tables<"projects">,
  "id" | "user_id" | "github_repo" | "github_branch"
>;

/** Commits fetched on every sync: enough for the GitHub tab. */
export const COMMITS_PER_SYNC = 10;

/** Saves commits; one already saved gets its repository updated. */
export async function saveCommits(
  db: Db,
  project: Pick<GithubProject, "id" | "user_id">,
  repo: string,
  commits: PushCommit[],
) {
  if (commits.length === 0) return;
  await db
    .from("project_commits")
    .upsert(
      commits.map((commit) => ({
        ...commit,
        repo,
        user_id: project.user_id,
        project_id: project.id,
      })),
      { onConflict: "project_id,sha" },
    )
    .throwOnError();
}

/**
 * Fetches the latest commits and records the result on the project.
 * Returns the GitHub error code, or null when everything went well.
 * Database errors are thrown: they are not GitHub's fault.
 */
export async function syncProject(
  db: Db,
  api: GithubApi,
  project: GithubProject,
): Promise<GithubErrorCode | null> {
  const repo = project.github_repo;
  if (!repo) {
    await db
      .from("projects")
      .update({
        github_error: null,
        github_synced_at: null,
        github_hook_missing: false,
      })
      .eq("id", project.id)
      .throwOnError();
    return null;
  }
  let code: GithubErrorCode | null = null;
  try {
    const info = await api.getRepo(repo);
    const commits = await api.listCommits(
      info.fullName,
      project.github_branch,
      COMMITS_PER_SYNC,
    );
    // Under the project's own spelling, which the card compares with.
    await saveCommits(db, project, repo, commits);
  } catch (error) {
    if (!(error instanceof GithubError)) throw error;
    code = error.code;
  }
  await db
    .from("projects")
    .update(
      code
        ? { github_error: code }
        : { github_error: null, github_synced_at: new Date().toISOString() },
    )
    .eq("id", project.id)
    .throwOnError();
  return code;
}

export type WebhookSettings = {
  /** From webhookTarget(): null when APP_URL is not a public https address. */
  target: string | null;
  secret: string | undefined;
};

/** ok: the webhook exists; manual: GitHub refused; skipped: local run, GitHub untouched. */
export type HookResult =
  { result: "ok"; createdId: number | null } | { result: "manual" | "skipped" };

function devNotice() {
  if (process.env.NODE_ENV !== "production") {
    console.info(
      "[github] APP_URL is not a public https address: webhooks are left alone.",
    );
  }
}

/** A webhook added by hand may differ in case or a trailing slash. */
const sameUrl = (url: string | null, target: string) =>
  url !== null &&
  url.replace(/\/+$/, "").toLowerCase() ===
    target.replace(/\/+$/, "").toLowerCase();

/** Creates the push webhook unless one already points at us. */
export async function ensureWebhook(
  api: GithubApi,
  { target, secret }: WebhookSettings,
  repo: string,
): Promise<HookResult> {
  if (!target) {
    devNotice();
    return { result: "skipped" };
  }
  if (!secret) return { result: "manual" };
  try {
    const hooks = await api.listHooks(repo);
    if (hooks.some((hook) => sameUrl(hook.url, target))) {
      return { result: "ok", createdId: null };
    }
    return {
      result: "ok",
      createdId: await api.createHook(repo, target, secret),
    };
  } catch (error) {
    if (!(error instanceof GithubError)) throw error;
    return { result: "manual" };
  }
}

export type CreatedHook = { id: string; repo: string; hook_id: number };

/**
 * Deletes the app's webhooks of repositories no project uses any more.
 * Returns the ids of the rows to forget: deleted, or already gone on GitHub.
 */
export async function removeUnusedWebhooks(
  api: GithubApi,
  { target }: WebhookSettings,
  created: CreatedHook[],
  usedRepos: string[],
): Promise<string[]> {
  if (!target) {
    devNotice();
    return [];
  }
  const forgotten: string[] = [];
  for (const hook of created) {
    if (usedRepos.some((repo) => sameRepo(repo, hook.repo))) continue;
    try {
      await api.deleteHook(hook.repo, hook.hook_id);
    } catch (error) {
      if (!(error instanceof GithubError)) throw error;
      // Not gone: keep the row and try again at the next save.
      if (error.status !== 404) continue;
    }
    forgotten.push(hook.id);
  }
  return forgotten;
}

/** Makes the user's webhooks match the repositories of their projects. */
export async function reconcileWebhooks(
  db: Db,
  api: GithubApi,
  settings: WebhookSettings,
  userId: string,
) {
  // Before any query: a local run has nothing to do here.
  if (!settings.target) {
    devNotice();
    return;
  }
  const [{ data: created }, { data: projects }] = await Promise.all([
    db
      .from("github_webhooks")
      .select("id, repo, hook_id")
      .eq("user_id", userId)
      .throwOnError(),
    db
      .from("projects")
      .select("github_repo")
      .eq("user_id", userId)
      .not("github_repo", "is", null)
      .throwOnError(),
  ]);
  const used = projects.flatMap(({ github_repo }) =>
    github_repo ? [github_repo] : [],
  );
  const forgotten = await removeUnusedWebhooks(api, settings, created, used);
  if (forgotten.length > 0) {
    await db
      .from("github_webhooks")
      .delete()
      .in("id", forgotten)
      .throwOnError();
  }
}

/** Remembers a webhook the app created, replacing an older record of the repository. */
export async function rememberWebhook(
  db: Db,
  userId: string,
  repo: string,
  hookId: number,
) {
  const { data: rows } = await db
    .from("github_webhooks")
    .select("id, repo")
    .eq("user_id", userId)
    .throwOnError();
  const old = rows.filter((row) => sameRepo(row.repo, repo)).map((r) => r.id);
  if (old.length > 0) {
    await db.from("github_webhooks").delete().in("id", old).throwOnError();
  }
  await db
    .from("github_webhooks")
    .insert({ user_id: userId, repo, hook_id: hookId })
    .throwOnError();
}

/** Marks every project of the repository: the GitHub tab shows manual steps for them. */
export async function setHookMissing(
  db: Db,
  userId: string,
  repo: string,
  missing: boolean,
) {
  const { data: projects } = await db
    .from("projects")
    .select("id, github_repo")
    .eq("user_id", userId)
    .not("github_repo", "is", null)
    .throwOnError();
  const ids = projects
    .filter(({ github_repo }) => github_repo && sameRepo(github_repo, repo))
    .map(({ id }) => id);
  if (ids.length === 0) return;
  await db
    .from("projects")
    .update({ github_hook_missing: missing })
    .in("id", ids)
    .throwOnError();
}

/**
 * Daily fallback for missed webhooks (FR-P-04, SPEC 7.1 step 5): syncs every project
 * "В процессе" with a repository. Commits only, webhooks are left alone.
 * Not scheduled yet: the cron arrives in stage 9.
 */
export async function syncAllInProgress(
  db: Db = createAdminClient(),
  api: GithubApi = createGithubApi(),
) {
  const { data: projects } = await db
    .from("projects")
    .select("id, user_id, github_repo, github_branch")
    .eq("status", "in_progress")
    .not("github_repo", "is", null)
    .throwOnError();
  let failed = 0;
  // One by one: a few projects, and GitHub limits parallel requests.
  for (const project of projects) {
    if (await syncProject(db, api, project)) failed += 1;
  }
  return { total: projects.length, failed };
}
