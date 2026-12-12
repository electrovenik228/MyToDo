import {
  BOARD_STATUSES,
  isBoardStatus,
  PRIORITIES,
  PROJECT_TYPES,
  type BoardStatus,
  type ProjectPriority,
  type ProjectType,
} from "./labels";

export type ProjectFilters = {
  types: ProjectType[];
  priorities: ProjectPriority[];
  tags: string[];
  search: string;
};

export const NO_FILTERS: ProjectFilters = {
  types: [],
  priorities: [],
  tags: [],
  search: "",
};

type Params = Pick<URLSearchParams, "get" | "getAll">;

/** Unknown values in the URL are dropped. */
function pickKnown<T extends string>(known: readonly T[], values: string[]) {
  return known.filter((item) => values.includes(item));
}

export function parseFilters(params: Params): ProjectFilters {
  return {
    types: pickKnown(PROJECT_TYPES, params.getAll("type")),
    priorities: pickKnown(PRIORITIES, params.getAll("priority")),
    tags: [...new Set(params.getAll("tag").filter(Boolean))],
    search: params.get("q") ?? "",
  };
}

/** The open tab on a phone. */
export function parseTab(params: Params): BoardStatus {
  const value = params.get("status") ?? "";
  return isBoardStatus(value) ? value : BOARD_STATUSES[0];
}

/** Writes filters into a copy of the query and keeps its other keys. */
export function withFilters(
  current: string | URLSearchParams,
  filters: ProjectFilters,
): URLSearchParams {
  const params = new URLSearchParams(current);
  for (const key of ["type", "priority", "tag", "q"]) params.delete(key);
  for (const type of filters.types) params.append("type", type);
  for (const value of filters.priorities) params.append("priority", value);
  for (const tag of filters.tags) params.append("tag", tag);
  if (filters.search) params.set("q", filters.search);
  return params;
}

export function countFilters({ types, priorities, tags }: ProjectFilters) {
  return types.length + priorities.length + tags.length;
}

export function hasFilters(filters: ProjectFilters): boolean {
  return countFilters(filters) > 0 || filters.search.trim() !== "";
}

type Filterable = {
  title: string;
  type: ProjectType;
  priority: ProjectPriority;
  tags: string[];
};

/** Any value inside a group, all groups together. */
export function matchesFilters(
  project: Filterable,
  { types, priorities, tags, search }: ProjectFilters,
): boolean {
  const query = search.trim().toLowerCase();
  return (
    (types.length === 0 || types.includes(project.type)) &&
    (priorities.length === 0 || priorities.includes(project.priority)) &&
    (tags.length === 0 || tags.some((tag) => project.tags.includes(tag))) &&
    project.title.toLowerCase().includes(query)
  );
}
