import {
  useMutation,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";
import type { TablesUpdate } from "@/lib/database.types";
import { removeUnusedGithubHooks } from "@/lib/github/actions";
import { createClient } from "@/lib/supabase/client";
import { STATUS_LABELS, type ProjectStatus } from "./labels";
import { topPosition, type PositionChange } from "./position";
import {
  fetchStatusBeforeArchive,
  getColumn,
  projectKeys,
  projectsQuery,
  type Project,
} from "./queries";
import type { ProjectFormData } from "./schemas";

// Saves run one after another, so the last change of a card wins in the database too.
const scope = { id: "projects" };

async function saveProject(id: string, patch: TablesUpdate<"projects">) {
  const { data } = await createClient()
    .from("projects")
    .update(patch)
    .eq("id", id)
    .select()
    // Fails when the project is already deleted on another device.
    .single()
    .throwOnError();
  return data;
}

/** Shows the change at once; returns the list to put back on error. */
async function applyToList(
  queryClient: QueryClient,
  update: (projects: Project[]) => Project[],
) {
  await queryClient.cancelQueries({ queryKey: projectKeys.list });
  const previous = queryClient.getQueryData(projectsQuery.queryKey);
  if (previous) {
    queryClient.setQueryData(projectsQuery.queryKey, update(previous));
  }
  return { previous };
}

/** Callbacks shared by the optimistic mutations. */
function useListRollback() {
  const queryClient = useQueryClient();
  return {
    queryClient,
    rollback: (
      message: string,
      context: { previous: Project[] | undefined } | undefined,
    ) => {
      if (context?.previous) {
        queryClient.setQueryData(projectsQuery.queryKey, context.previous);
      }
      toast.error(message);
    },
    refresh: () => {
      // A refetch during the next save would bring back the old order.
      if (queryClient.isMutating() > 1) return;
      return queryClient.invalidateQueries({ queryKey: projectKeys.all });
    },
  };
}

export function useCreateProject() {
  const { queryClient, refresh } = useListRollback();
  return useMutation({
    scope,
    mutationFn: async ({
      status,
      values,
    }: {
      status: ProjectStatus;
      values: ProjectFormData;
    }) => {
      const projects = await queryClient.ensureQueryData(projectsQuery);
      const { data } = await createClient()
        .from("projects")
        .insert({
          ...values,
          status,
          position: topPosition(getColumn(projects, status)),
        })
        .select()
        .single()
        .throwOnError();
      return data;
    },
    onSuccess: (project) => {
      queryClient.setQueryData(projectsQuery.queryKey, (projects) =>
        projects ? [...projects, project] : projects,
      );
      void refresh();
    },
  });
}

export function useUpdateProject() {
  const { queryClient, refresh } = useListRollback();
  return useMutation({
    scope,
    mutationFn: ({ id, values }: { id: string; values: ProjectFormData }) =>
      saveProject(id, values),
    onSuccess: (saved) => {
      queryClient.setQueryData(projectsQuery.queryKey, (projects) =>
        projects?.map((project) => (project.id === saved.id ? saved : project)),
      );
      void refresh();
    },
  });
}

type Move = {
  id: string;
  status: ProjectStatus;
  /** Includes the moved card; more than one entry renumbers the column. */
  changes: PositionChange[];
  /** Shown after saving. Here and not in mutate(): the card may be gone by then. */
  message?: string;
};

function useMove() {
  const { queryClient, rollback, refresh } = useListRollback();
  return useMutation({
    scope,
    mutationFn: async ({ id, status, changes }: Move) => {
      await Promise.all(
        changes.map((change) =>
          saveProject(change.id, {
            position: change.position,
            ...(change.id === id && { status }),
          }),
        ),
      );
    },
    onMutate: ({ id, status, changes }) => {
      const positions = new Map(changes.map((c) => [c.id, c.position]));
      return applyToList(queryClient, (projects) =>
        projects.map((project) => {
          const position = positions.get(project.id);
          if (position === undefined) return project;
          return {
            ...project,
            position,
            status: project.id === id ? status : project.status,
          };
        }),
      );
    },
    onSuccess: (_data, { message }) => {
      if (message) toast.success(message);
    },
    onError: (_error, _move, context) =>
      rollback("Не получилось переместить. Попробуй ещё раз.", context),
    onSettled: refresh,
  });
}

/** Moving a project: by dragging, from the menu, to the archive and back. */
export function useMoveProject() {
  const queryClient = useQueryClient();
  const { mutate } = useMove();

  /** Puts the project at the top of a column, as the menus do. */
  const moveToTop = (id: string, status: ProjectStatus, message?: string) => {
    const projects = queryClient.getQueryData(projectsQuery.queryKey) ?? [];
    const position = topPosition(getColumn(projects, status));
    mutate({ id, status, changes: [{ id, position }], message });
  };

  return {
    place: (move: Move) => mutate(move),
    moveToTop,
    archive: (id: string) => moveToTop(id, "archived", "Проект в архиве"),
    restore: async (id: string) => {
      try {
        const status = await fetchStatusBeforeArchive(queryClient, id);
        moveToTop(id, status, `Проект снова в «${STATUS_LABELS[status]}»`);
      } catch {
        toast.error("Не получилось вернуть проект. Попробуй ещё раз.");
      }
    },
  };
}

export function useDeleteProject() {
  const { queryClient, rollback, refresh } = useListRollback();
  return useMutation({
    scope,
    mutationFn: async (id: string) => {
      await createClient()
        .from("projects")
        .delete()
        .eq("id", id)
        .throwOnError();
    },
    onMutate: (id) =>
      applyToList(queryClient, (projects) =>
        projects.filter((project) => project.id !== id),
      ),
    onSuccess: (_data, id, context) => {
      toast.success("Проект удалён");
      const deleted = context.previous?.find((project) => project.id === id);
      // Its repository may need no webhook any more. Failures wait for the next save.
      if (deleted?.github_repo) void removeUnusedGithubHooks().catch(() => {});
    },
    onError: (_error, _id, context) =>
      rollback("Не получилось удалить. Попробуй ещё раз.", context),
    onSettled: refresh,
  });
}
