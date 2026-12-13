import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { Database } from "@/lib/database.types";
import { projectKeys } from "@/lib/projects/queries";
import { createClient } from "@/lib/supabase/client";
import { connectProjectGithub } from "./actions";
import { githubErrorText } from "./repo";

/**
 * A pushed commit reaches the database through the webhook, not through this tab:
 * asking again every 15 s puts it on the screen within the 30 s of SPEC section 11.
 */
const POLL_MS = 15_000;

export const githubKeys = {
  all: [...projectKeys.all, "github"] as const,
  commits: (id: string) => [...projectKeys.all, "github", id] as const,
};

/** The latest commit and the sync state of every project with a repository. */
const githubQuery = queryOptions({
  queryKey: githubKeys.all,
  queryFn: async ({ signal }) => {
    const { data } = await createClient()
      .from("project_github")
      .select("*")
      .abortSignal(signal)
      .throwOnError();
    return new Map(data.map((row) => [row.project_id, row]));
  },
  refetchInterval: POLL_MS,
});

export type ProjectGithub =
  Database["public"]["Views"]["project_github"]["Row"];

export const useProjectGithub = () => useQuery(githubQuery);

/** LIKE treats "_" and "%" as wildcards; repository names often have "_". */
const escapeLike = (value: string) => value.replace(/[\\%_]/g, "\\$&");

export const COMMITS_ON_TAB = 10;

const commitsQuery = (id: string, repo: string) =>
  queryOptions({
    queryKey: [...githubKeys.commits(id), repo.toLowerCase()],
    queryFn: async ({ signal }) => {
      const { data } = await createClient()
        .from("project_commits")
        .select("sha, message, author, committed_at, url")
        .eq("project_id", id)
        // Commits of an earlier repository stay for analytics, not for this list.
        .ilike("repo", escapeLike(repo))
        .order("committed_at", { ascending: false })
        .limit(COMMITS_ON_TAB)
        .abortSignal(signal)
        .throwOnError();
      return data;
    },
    refetchInterval: POLL_MS,
  });

export const useProjectCommits = (id: string, repo: string) =>
  useQuery(commitsQuery(id, repo));

/**
 * Syncs a project with GitHub: after saving it and from «Обновить».
 * `afterSave` points to the manual steps when the webhook could not be created.
 */
export function useConnectGithub() {
  const queryClient = useQueryClient();
  const router = useRouter();
  return useMutation({
    mutationFn: ({ id }: { id: string; afterSave: boolean }) =>
      connectProjectGithub({ id }),
    onSuccess: ({ error, hook }, { id, afterSave }) => {
      const text = githubErrorText(error);
      if (text) {
        toast.error(text);
      } else if (afterSave && (hook === "manual" || hook === "skipped")) {
        toast.warning(
          "Вебхук не создан. Как добавить вручную — во вкладке GitHub",
          {
            duration: 10_000,
            action: {
              label: "Открыть",
              onClick: () => router.push(`/projects/${id}?tab=github`),
            },
          },
        );
      } else if (!afterSave) {
        toast.success("Коммиты обновлены");
      }
    },
    onError: () => {
      toast.error("Не получилось связаться с GitHub. Попробуй ещё раз.");
    },
    onSettled: () => {
      // As in the project mutations: a refetch during a move brings back the old order.
      if (queryClient.isMutating() > 1) {
        return queryClient.invalidateQueries({ queryKey: githubKeys.all });
      }
      // Error text and the webhook flag live on the project row too.
      return queryClient.invalidateQueries({ queryKey: projectKeys.all });
    },
  });
}
