import { describe, expect, test, vi } from "vitest";
import { GithubError, toGithubError, type GithubApi } from "@/lib/github/api";
import {
  ensureWebhook,
  removeUnusedWebhooks,
  type WebhookSettings,
} from "@/lib/github/sync";
import { webhookTarget } from "@/lib/github/target";

const TARGET = "https://my-to-do.example.app/api/github/webhook";
const settings: WebhookSettings = { target: TARGET, secret: "secret" };
const local: WebhookSettings = { target: null, secret: "secret" };

/** A GitHub that fails the test on any call that is not overridden. */
function fakeApi(overrides: Partial<GithubApi> = {}) {
  const fail = (name: string) =>
    vi.fn(() => {
      throw new Error(`GitHub must not be called: ${name}`);
    });
  return {
    getRepo: fail("getRepo"),
    listCommits: fail("listCommits"),
    listHooks: fail("listHooks"),
    createHook: fail("createHook"),
    deleteHook: fail("deleteHook"),
    ...overrides,
  } as { [K in keyof GithubApi]: ReturnType<typeof vi.fn> & GithubApi[K] };
}

describe("webhookTarget: hooks are managed only from a public https address", () => {
  test.each([
    [
      "https://my-to-do-one-rose.vercel.app",
      "https://my-to-do-one-rose.vercel.app/api/github/webhook",
    ],
    [
      "https://my-to-do-one-rose.vercel.app/",
      "https://my-to-do-one-rose.vercel.app/api/github/webhook",
    ],
    ["https://example.com/some/path", "https://example.com/api/github/webhook"],
  ])("%s", (appUrl, expected) => {
    expect(webhookTarget(appUrl)).toBe(expected);
  });

  test.each([
    undefined,
    "",
    "not a url",
    "http://my-to-do-one-rose.vercel.app",
    "http://localhost:3000",
    "https://localhost:3000",
    "https://127.0.0.1:3100",
    "https://[::1]:3000",
    "https://0.0.0.0",
    "https://app.localhost",
    "https://LOCALHOST",
  ])("%j → null", (appUrl) => {
    expect(webhookTarget(appUrl)).toBeNull();
  });
});

describe("ensureWebhook", () => {
  test("local run: no GitHub call, the hint is shown", async () => {
    const api = fakeApi();
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    expect(await ensureWebhook(api, local, "me/site")).toEqual({
      result: "skipped",
    });
    expect(info).toHaveBeenCalledOnce();
    info.mockRestore();
  });

  test("creates the webhook when none points at the app", async () => {
    const api = fakeApi({
      listHooks: vi.fn(async () => [{ id: 1, url: "https://other.example" }]),
      createHook: vi.fn(async () => 42),
    });
    expect(await ensureWebhook(api, settings, "me/site")).toEqual({
      result: "ok",
      createdId: 42,
    });
    expect(api.createHook).toHaveBeenCalledWith("me/site", TARGET, "secret");
  });

  test("does not create a second one", async () => {
    const api = fakeApi({
      listHooks: vi.fn(async () => [
        { id: 7, url: `${TARGET.toUpperCase().replace("HTTPS", "https")}/` },
      ]),
    });
    expect(await ensureWebhook(api, settings, "me/site")).toEqual({
      result: "ok",
      createdId: null,
    });
    expect(api.createHook).not.toHaveBeenCalled();
  });

  test("no permission: manual steps", async () => {
    const api = fakeApi({
      listHooks: vi.fn(async () => {
        throw new GithubError("not_found", 403);
      }),
    });
    expect(await ensureWebhook(api, settings, "me/site")).toEqual({
      result: "manual",
    });
  });

  test("no secret: manual steps, without asking GitHub", async () => {
    const api = fakeApi();
    expect(
      await ensureWebhook(
        api,
        { target: TARGET, secret: undefined },
        "me/site",
      ),
    ).toEqual({ result: "manual" });
  });
});

describe("removeUnusedWebhooks", () => {
  const created = [
    { id: "row-used", repo: "Me/Site", hook_id: 1 },
    { id: "row-old", repo: "me/old", hook_id: 2 },
    { id: "row-gone", repo: "me/gone", hook_id: 3 },
    { id: "row-locked", repo: "me/locked", hook_id: 4 },
  ];

  test("local run: deletes nothing and calls nothing", async () => {
    const api = fakeApi();
    vi.spyOn(console, "info").mockImplementationOnce(() => {});
    expect(await removeUnusedWebhooks(api, local, created, [])).toEqual([]);
  });

  test("deletes hooks of repositories no project uses", async () => {
    const api = fakeApi({
      deleteHook: vi.fn(async (repo: string) => {
        if (repo === "me/gone") throw new GithubError("not_found", 404);
        if (repo === "me/locked") throw new GithubError("not_found", 403);
      }),
    });
    const forgotten = await removeUnusedWebhooks(api, settings, created, [
      "me/site",
    ]);
    // Used (any case) stays; deleted and already-gone rows go; refused stays for later.
    expect(forgotten).toEqual(["row-old", "row-gone"]);
    expect(api.deleteHook).toHaveBeenCalledTimes(3);
    expect(api.deleteHook).not.toHaveBeenCalledWith("Me/Site", 1);
  });
});

describe("toGithubError", () => {
  const requestError = (status: number, headers = {}) => ({
    status,
    response: { headers },
  });

  test.each([
    [requestError(404), "not_found"],
    [requestError(403), "not_found"],
    [requestError(401), "bad_token"],
    [requestError(403, { "x-ratelimit-remaining": "0" }), "rate_limited"],
    [requestError(429), "rate_limited"],
    [requestError(403, { "retry-after": "60" }), "rate_limited"],
    [requestError(500), "unknown"],
    [new Error("network"), "unknown"],
    [null, "unknown"],
  ])("%j → %s", (error, code) => {
    expect(toGithubError(error).code).toBe(code);
  });

  test("the message carries no request details", () => {
    const error = toGithubError({
      status: 401,
      request: { headers: { authorization: "token secret-token" } },
    });
    expect(error.message).not.toContain("secret-token");
  });
});
