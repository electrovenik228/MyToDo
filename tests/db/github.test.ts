import { afterAll, beforeAll, expect, test } from "vitest";
import { createUser, deleteUser, must, type TestUser } from "./helpers";

const UNIQUE_VIOLATION = "23505";
const CHECK_VIOLATION = "23514";

let owner: TestUser;

beforeAll(async () => {
  owner = await createUser();
});

afterAll(async () => {
  await deleteUser(owner);
});

async function createProject(github_repo: string | null) {
  const { id } = await must(
    owner.client
      .from("projects")
      .insert({ title: "Сайт", github_repo })
      .select("id")
      .single(),
  );
  return id;
}

function commit(project_id: string, repo: string, sha: string, day: number) {
  return {
    project_id,
    repo,
    sha,
    message: `commit ${sha}\n\nbody`,
    author: "Me",
    committed_at: `2026-12-${String(day).padStart(2, "0")}T10:00:00Z`,
    url: `https://github.com/${repo}/commit/${sha}`,
  };
}

async function latest(project_id: string) {
  const { data, error } = await owner.client
    .from("project_github")
    .select("sha, message, github_repo, github_error")
    .eq("project_id", project_id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

test("the view shows the newest commit of the current repository only", async () => {
  const id = await createProject("me/old");
  await must(
    owner.client
      .from("project_commits")
      .insert([
        commit(id, "me/old", "a1", 1),
        commit(id, "me/old", "a2", 9),
        commit(id, "Me/New", "b1", 5),
      ])
      .select("id"),
  );
  expect(await latest(id)).toMatchObject({ sha: "a2", github_repo: "me/old" });

  // The repository changes: old commits stay, but the card shows the new one.
  await must(
    owner.client
      .from("projects")
      .update({ github_repo: "me/new" })
      .eq("id", id)
      .select("id"),
  );
  expect(await latest(id)).toMatchObject({ sha: "b1", github_repo: "me/new" });
  const all = await must(
    owner.client.from("project_commits").select("sha").eq("project_id", id),
  );
  expect(all).toHaveLength(3);
});

test("a project without commits is listed with an empty commit", async () => {
  const id = await createProject("me/empty");
  expect(await latest(id)).toMatchObject({
    sha: null,
    github_repo: "me/empty",
  });
});

test("a project without a repository is not in the view", async () => {
  const id = await createProject(null);
  expect(await latest(id)).toBeNull();
});

test("only known error codes are stored", async () => {
  const id = await createProject("me/site");
  const ok = await owner.client
    .from("projects")
    .update({ github_error: "rate_limited" })
    .eq("id", id);
  expect(ok.error).toBeNull();
  const bad = await owner.client
    .from("projects")
    .update({ github_error: "что-то" })
    .eq("id", id);
  expect(bad.error?.code).toBe(CHECK_VIOLATION);
});

test("one webhook record per repository, regardless of case", async () => {
  await must(
    owner.client
      .from("github_webhooks")
      .insert({ repo: "me/hooked", hook_id: 1 })
      .select("id"),
  );
  const { error } = await owner.client
    .from("github_webhooks")
    .insert({ repo: "Me/Hooked", hook_id: 2 });
  expect(error?.code).toBe(UNIQUE_VIOLATION);
});

test("a commit needs its repository", async () => {
  const id = await createProject("me/site2");
  const { repo: _repo, ...withoutRepo } = commit(id, "me/site2", "c1", 1);
  void _repo;
  const { error } = await owner.client
    .from("project_commits")
    // @ts-expect-error: the column is required, the database must refuse too.
    .insert(withoutRepo);
  expect(error?.code).toBe("23502");
});
