// Safe for the browser: the form uses it, and it knows nothing about the token.

/** Accepts "owner/name", an https link or a git@ address; returns "owner/name". */
export function parseGithubRepo(value: string): string | null {
  const path = value
    .trim()
    .replace(/^(?:https?:\/\/)?(?:www\.)?github\.com\//i, "")
    .replace(/^git@github\.com:/i, "")
    .replace(/[?#].*$/, "");
  const match = /^([A-Za-z0-9-]+)\/([A-Za-z0-9._-]+)(?:\/.*)?$/.exec(path);
  if (!match) return null;
  const name = match[2].replace(/\.git$/, "");
  return name && !/^\.+$/.test(name) ? `${match[1]}/${name}` : null;
}

/** "owner/name" → { owner, repo }, as Octokit takes it. */
export function splitRepo(fullName: string): { owner: string; repo: string } {
  const [owner = "", repo = ""] = fullName.split("/");
  return { owner, repo };
}

/** GitHub compares repository names without case. */
export const sameRepo = (a: string, b: string) =>
  a.toLowerCase() === b.toLowerCase();

/**
 * A branch name as git allows it, simplified: no spaces, no special characters,
 * no "..", not starting with "-" or "/", not ending with "/" or ".lock".
 */
export function isValidBranch(value: string): boolean {
  return (
    value.length <= 255 &&
    /^[^\s~^:?*[\\\x00-\x1f\x7f]+$/.test(value) &&
    !value.includes("..") &&
    !value.includes("//") &&
    !value.includes("@{") &&
    !/^[-/]|[/.]$|\.lock$/.test(value)
  );
}

/** What the card and the tab show for each sync error code. */
export const GITHUB_ERROR_TEXT = {
  not_found: "Репозиторий не найден или у токена нет к нему доступа",
  branch_not_found: "Такой ветки нет в репозитории",
  rate_limited: "GitHub ограничил запросы, попробуй позже",
  bad_token: "Токен GitHub не работает: проверь GITHUB_TOKEN",
  unknown: "GitHub не ответил, попробуй позже",
} as const;

export type GithubErrorCode = keyof typeof GITHUB_ERROR_TEXT;

/** The column is free text for the client: an unknown code reads as a general error. */
export function githubErrorText(code: string | null): string | null {
  if (code === null) return null;
  return code in GITHUB_ERROR_TEXT
    ? GITHUB_ERROR_TEXT[code as GithubErrorCode]
    : GITHUB_ERROR_TEXT.unknown;
}

/** First line of a commit message. */
export const commitTitle = (message: string) =>
  message.split(/\r?\n/, 1)[0]?.trim() ?? "";
