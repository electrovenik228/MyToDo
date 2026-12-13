// Server only: holds the token. Import from server actions, routes and cron.
import { Octokit } from "@octokit/rest";
import { getGithubEnv } from "@/lib/env";
import type { GithubErrorCode } from "./repo";
import { splitRepo } from "./repo";
import type { PushCommit } from "./webhook";

/** Each GitHub request gives up after this, so a save never hangs. */
const REQUEST_TIMEOUT_MS = 8_000;

export type RepoInfo = { fullName: string; defaultBranch: string };
export type Hook = { id: number; url: string | null };

/** What the rest of the app needs from GitHub. Tests pass their own. */
export type GithubApi = {
  getRepo(repo: string): Promise<RepoInfo>;
  /** Newest first; an empty repository gives an empty list. null = default branch. */
  listCommits(
    repo: string,
    branch: string | null,
    limit: number,
  ): Promise<PushCommit[]>;
  listHooks(repo: string): Promise<Hook[]>;
  createHook(repo: string, url: string, secret: string): Promise<number>;
  deleteHook(repo: string, id: number): Promise<void>;
};

/**
 * A failed GitHub request. `code` is what the card shows; `status` lets webhook
 * code tell "not allowed" from the rest.
 */
export class GithubError extends Error {
  constructor(
    readonly code: GithubErrorCode,
    readonly status: number | null,
  ) {
    super(`GitHub request failed: ${code} (${status ?? "no status"})`);
    this.name = "GithubError";
  }
}

type RequestErrorLike = {
  status: number;
  response?: { headers?: Record<string, string | number | undefined> };
};

function isRequestError(error: unknown): error is RequestErrorLike {
  return (
    typeof error === "object" &&
    error !== null &&
    "status" in error &&
    typeof error.status === "number"
  );
}

/** Octokit error → our code. Never includes the request, which carries the token. */
export function toGithubError(error: unknown): GithubError {
  if (error instanceof GithubError) return error;
  if (!isRequestError(error)) return new GithubError("unknown", null);
  const { status } = error;
  const headers = error.response?.headers ?? {};
  // The secondary limit answers 403 with retry-after instead of a zero count.
  const limited =
    String(headers["x-ratelimit-remaining"]) === "0" ||
    headers["retry-after"] !== undefined;
  if (status === 429 || (status === 403 && limited)) {
    return new GithubError("rate_limited", status);
  }
  if (status === 401) return new GithubError("bad_token", status);
  // A fine-grained token answers 404 for repositories outside its list.
  if (status === 403 || status === 404) {
    return new GithubError("not_found", status);
  }
  return new GithubError("unknown", status);
}

async function call<T>(request: () => Promise<T>): Promise<T> {
  try {
    return await request();
  } catch (error) {
    throw toGithubError(error);
  }
}

/** Octokit with the token from GITHUB_TOKEN; bad_token when it is not set. */
export function createGithubApi(): GithubApi {
  const { token, apiUrl } = getGithubEnv();
  if (!token) {
    return new Proxy({} as GithubApi, {
      get: () => () => Promise.reject(new GithubError("bad_token", null)),
    });
  }
  const octokit = new Octokit({
    auth: token,
    baseUrl: apiUrl,
    userAgent: "mytodo",
    request: {
      fetch: (input: RequestInfo | URL, init?: RequestInit) =>
        fetch(input, {
          ...init,
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        }),
    },
    // Octokit prints failed requests by default; the code decides what to log.
    log: {
      debug: () => {},
      info: () => {},
      warn: () => {},
      error: () => {},
    },
  });

  return {
    getRepo: (repo) =>
      call(async () => {
        const { data } = await octokit.rest.repos.get(splitRepo(repo));
        return { fullName: data.full_name, defaultBranch: data.default_branch };
      }),

    listCommits: async (repo, branch, limit) => {
      try {
        const { data } = await octokit.rest.repos.listCommits({
          ...splitRepo(repo),
          ...(branch && { sha: branch }),
          per_page: limit,
        });
        return data.map((item) => ({
          sha: item.sha,
          message: item.commit.message,
          author:
            item.commit.author?.name ?? item.author?.login ?? "неизвестно",
          committed_at: new Date(
            item.commit.committer?.date ??
              item.commit.author?.date ??
              Date.now(),
          ).toISOString(),
          url: item.html_url,
        }));
      } catch (error) {
        if (isRequestError(error)) {
          // "Git Repository is empty".
          if (error.status === 409) return [];
          // Callers check the repository first: here the branch is what is missing.
          if (branch && (error.status === 404 || error.status === 422)) {
            throw new GithubError("branch_not_found", error.status);
          }
        }
        throw toGithubError(error);
      }
    },

    listHooks: (repo) =>
      call(async () => {
        const hooks = await octokit.paginate(octokit.rest.repos.listWebhooks, {
          ...splitRepo(repo),
          per_page: 100,
        });
        return hooks.map((hook) => ({
          id: hook.id,
          url: hook.config.url ?? null,
        }));
      }),

    createHook: (repo, url, secret) =>
      call(async () => {
        const { data } = await octokit.rest.repos.createWebhook({
          ...splitRepo(repo),
          name: "web",
          active: true,
          events: ["push"],
          config: { url, secret, content_type: "json", insecure_ssl: "0" },
        });
        return data.id;
      }),

    deleteHook: (repo, id) =>
      call(async () => {
        await octokit.rest.repos.deleteWebhook({
          ...splitRepo(repo),
          hook_id: id,
        });
      }),
  };
}
