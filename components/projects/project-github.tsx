"use client";

import {
  ExternalLink,
  GitBranch,
  RefreshCw,
  TriangleAlert,
} from "lucide-react";
import { LoadError } from "@/components/load-error";
import { Button, buttonVariants } from "@/components/ui/button";
import { formatAgo } from "@/lib/dates";
import {
  useConnectGithub,
  useProjectCommits,
  useProjectGithub,
} from "@/lib/github/queries";
import { commitTitle, githubErrorText } from "@/lib/github/repo";
import { WEBHOOK_PATH } from "@/lib/github/target";
import type { Project } from "@/lib/projects/queries";
import { cn } from "@/lib/utils";
import { GithubIcon } from "./github-icon";

function GithubError({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  return (
    <p className={cn("flex gap-1.5 text-destructive", className)}>
      <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
      <span>{text}</span>
    </p>
  );
}

/** The commit line of a board card. Shows nothing until there is something to say. */
export function CardCommit({ projectId }: { projectId: string }) {
  const { data } = useProjectGithub();
  const row = data?.get(projectId);
  if (!row) return null;
  const error = githubErrorText(row.github_error);
  if (error) return <GithubError text={error} className="text-xs" />;
  if (!row.sha || !row.message || !row.committed_at) {
    return row.github_synced_at ? (
      <p className="text-xs text-muted-foreground">Коммитов пока нет</p>
    ) : null;
  }
  return (
    <div className="min-w-0 text-xs text-muted-foreground">
      <p className="flex items-center gap-1.5">
        <GithubIcon className="size-3.5 shrink-0" />
        <span className="truncate text-foreground">
          {commitTitle(row.message)}
        </span>
      </p>
      <p className="truncate pl-5">
        {row.author} · {formatAgo(row.committed_at)}
      </p>
    </div>
  );
}

const outlineLinkClass = cn(
  buttonVariants({ variant: "outline" }),
  "h-11 max-w-full px-3",
);

/** The GitHub tab of the project page. */
export function GithubTab({ project }: { project: Project }) {
  if (!project.github_repo) {
    return <p>Репозиторий не указан. Добавь его кнопкой «Изменить».</p>;
  }
  return <Connected project={project} repo={project.github_repo} />;
}

function Connected({ project, repo }: { project: Project; repo: string }) {
  const connect = useConnectGithub();
  const error = githubErrorText(project.github_error);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <a
          href={`https://github.com/${repo}`}
          target="_blank"
          rel="noreferrer"
          className={outlineLinkClass}
        >
          <GithubIcon className="size-4" />
          <span className="truncate">{repo}</span>
        </a>
        <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <GitBranch className="size-4" aria-hidden />
          {project.github_branch ?? "ветка по умолчанию"}
        </span>
      </div>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 text-sm">
          {error ? (
            <GithubError text={error} />
          ) : (
            <p className="text-muted-foreground">
              {project.github_synced_at
                ? `Обновлено ${formatAgo(project.github_synced_at)}`
                : "Ещё не обновлялось"}
            </p>
          )}
        </div>
        <Button
          variant="outline"
          className="h-11 shrink-0 px-3"
          disabled={connect.isPending}
          onClick={() => connect.mutate({ id: project.id, afterSave: false })}
        >
          <RefreshCw
            className={cn(connect.isPending && "animate-spin")}
            aria-hidden
          />
          {connect.isPending ? "Обновляю…" : "Обновить"}
        </Button>
      </div>
      {project.github_hook_missing && <ManualWebhook />}
      <CommitList projectId={project.id} repo={repo} />
    </div>
  );
}

function CommitList({ projectId, repo }: { projectId: string; repo: string }) {
  const {
    data: commits,
    isError,
    refetch,
  } = useProjectCommits(projectId, repo);
  if (!commits) {
    return isError ? (
      <LoadError onRetry={() => void refetch()} />
    ) : (
      <p className="text-muted-foreground">Загружаю коммиты…</p>
    );
  }
  if (commits.length === 0) {
    return <p className="text-muted-foreground">Коммитов пока нет.</p>;
  }
  return (
    <section aria-label="Последние коммиты">
      <ul className="-mx-3 flex flex-col">
        {commits.map((commit) => (
          <li key={commit.sha}>
            <a
              href={commit.url}
              target="_blank"
              rel="noreferrer"
              className="flex min-h-11 items-start gap-3 rounded-lg px-3 py-2 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 break-words">
                  {commitTitle(commit.message)}
                </span>
                <span className="block truncate text-sm text-muted-foreground">
                  {commit.author} · {formatAgo(commit.committed_at)} ·{" "}
                  <span className="font-mono">{commit.sha.slice(0, 7)}</span>
                </span>
              </span>
              <ExternalLink
                className="mt-1 size-4 shrink-0 text-muted-foreground"
                aria-hidden
              />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Steps for adding the webhook by hand. The secret itself never reaches the browser. */
function ManualWebhook() {
  const url =
    typeof window === "undefined"
      ? WEBHOOK_PATH
      : `${window.location.origin}${WEBHOOK_PATH}`;
  return (
    <section
      aria-labelledby="manual-webhook"
      className="rounded-xl border border-dashed p-4 text-sm"
    >
      <h3 id="manual-webhook" className="font-medium">
        Вебхук не создан
      </h3>
      <p className="mt-1 text-muted-foreground">
        Без него новые коммиты появятся только по кнопке «Обновить». Добавь его
        в репозитории:
      </p>
      <ol className="mt-3 flex list-decimal flex-col gap-1.5 pl-5">
        <li>Settings → Webhooks → Add webhook.</li>
        <li>
          Payload URL:{" "}
          <code className="rounded bg-muted px-1 py-0.5 break-all">{url}</code>
        </li>
        <li>
          Content type:{" "}
          <code className="rounded bg-muted px-1">application/json</code>
        </li>
        <li>Secret: значение GITHUB_WEBHOOK_SECRET из настроек Vercel.</li>
        <li>Which events: Just the push event. Сохрани.</li>
        <li>Вернись сюда и нажми «Обновить».</li>
      </ol>
    </section>
  );
}
