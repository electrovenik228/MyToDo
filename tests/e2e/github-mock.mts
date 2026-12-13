// A tiny GitHub API for e2e: the app's server calls it instead of api.github.com.
// Run by playwright.config.ts with `node`, which strips the types itself.
//
// Repositories: any "owner/name" exists, except names starting with "missing".
// Branches: "main" (default) and "dev". Each repository starts with 12 commits.
// Tests add commits with POST /__control/commits and read the calls with
// GET /__control/calls?repo=owner/name.
import { createHash } from "node:crypto";
import { createServer, type IncomingMessage } from "node:http";

const PORT = Number(process.env.GITHUB_MOCK_PORT ?? 3101);
const TOKEN = process.env.GITHUB_MOCK_TOKEN ?? "e2e-token";

type Commit = {
  sha: string;
  commit: {
    message: string;
    author: { name: string; date: string };
    committer: { name: string; date: string };
  };
  author: { login: string };
  html_url: string;
};

const commits = new Map<string, Commit[]>();
const calls: { repo: string; method: string; path: string }[] = [];

const sha = (repo: string, n: number) =>
  createHash("sha1").update(`${repo}#${n}`).digest("hex");

function commit(repo: string, n: number, message: string, date: Date): Commit {
  const id = sha(repo, n);
  const who = { name: "Тестер", date: date.toISOString() };
  return {
    sha: id,
    commit: { message, author: who, committer: who },
    author: { login: "tester" },
    html_url: `https://github.com/${repo}/commit/${id}`,
  };
}

function commitsOf(repo: string): Commit[] {
  const key = repo.toLowerCase();
  if (!commits.has(key)) {
    const hour = 3_600_000;
    commits.set(
      key,
      Array.from({ length: 12 }, (_, i) =>
        commit(
          repo,
          i,
          `Коммит ${12 - i}\n\nподробности`,
          new Date(Date.now() - (i + 2) * hour),
        ),
      ),
    );
  }
  return commits.get(key)!;
}

async function readBody(request: IncomingMessage): Promise<unknown> {
  let body = "";
  for await (const chunk of request) body += chunk;
  return body ? JSON.parse(body) : null;
}

const server = createServer(async (request, response) => {
  const send = (status: number, data: unknown) => {
    response.writeHead(status, { "content-type": "application/json" });
    response.end(JSON.stringify(data));
  };
  const url = new URL(request.url ?? "/", `http://localhost:${PORT}`);
  const path = url.pathname;

  if (path === "/__control/health") return send(200, { ok: true });
  if (path === "/__control/calls") {
    const repo = url.searchParams.get("repo")?.toLowerCase();
    return send(
      200,
      calls.filter((call) => call.repo === repo),
    );
  }
  if (path === "/__control/commits" && request.method === "POST") {
    const { repo, message } = (await readBody(request)) as {
      repo: string;
      message: string;
    };
    const list = commitsOf(repo);
    list.unshift(commit(repo, 100 + list.length, message, new Date()));
    return send(200, list[0]);
  }

  if (request.headers.authorization !== `token ${TOKEN}`) {
    return send(401, { message: "Bad credentials" });
  }

  const match = /^\/repos\/([^/]+)\/([^/]+)(\/.*)?$/.exec(path);
  if (!match) return send(404, { message: "Not Found" });
  const [, owner, name, rest = ""] = match;
  const repo = `${owner}/${name}`;
  calls.push({
    repo: repo.toLowerCase(),
    method: request.method ?? "",
    path: rest,
  });

  if (name.startsWith("missing")) return send(404, { message: "Not Found" });

  if (rest === "" && request.method === "GET") {
    return send(200, { full_name: repo, default_branch: "main" });
  }
  if (rest === "/commits" && request.method === "GET") {
    const branch = url.searchParams.get("sha");
    if (branch && branch !== "main" && branch !== "dev") {
      return send(404, { message: "No commit found for SHA" });
    }
    const limit = Number(url.searchParams.get("per_page") ?? 30);
    return send(200, commitsOf(repo).slice(0, limit));
  }
  if (rest === "/hooks" && request.method === "GET") return send(200, []);
  if (rest === "/hooks" && request.method === "POST") {
    return send(201, { id: 1, config: {} });
  }
  return send(404, { message: "Not Found" });
});

server.listen(PORT, () => {
  console.log(`GitHub mock on http://localhost:${PORT}`);
});
