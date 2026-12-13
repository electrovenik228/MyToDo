import { describe, expect, test } from "vitest";
import {
  commitsForBranch,
  parsePushEvent,
  readPayload,
  signBody,
  verifySignature,
} from "@/lib/github/webhook";
import ping from "../fixtures/github/ping.json";
import push from "../fixtures/github/push.json";

const SECRET = "test-secret-of-32-characters-long!";
const body = JSON.stringify(push);

describe("verifySignature", () => {
  test("accepts the right signature", () => {
    expect(verifySignature(body, signBody(body, SECRET), SECRET)).toBe(true);
  });

  test("accepts the hex in upper case", () => {
    const signature = signBody(body, SECRET).replace(/[a-f]/g, (c) =>
      c.toUpperCase(),
    );
    expect(verifySignature(body, signature.replace("SHA", "sha"), SECRET)).toBe(
      true,
    );
  });

  test("refuses a wrong secret or a changed body", () => {
    expect(verifySignature(body, signBody(body, "other"), SECRET)).toBe(false);
    expect(verifySignature(`${body} `, signBody(body, SECRET), SECRET)).toBe(
      false,
    );
  });

  test("refuses a missing or malformed header", () => {
    const hex = signBody(body, SECRET).slice("sha256=".length);
    for (const signature of [
      null,
      "",
      hex,
      `sha1=${hex.slice(0, 40)}`,
      `sha256=${hex.slice(0, 62)}`,
      `sha256=${hex}00`,
      `sha256=${"z".repeat(64)}`,
    ]) {
      expect(verifySignature(body, signature, SECRET), String(signature)).toBe(
        false,
      );
    }
  });

  test("refuses everything when the secret is empty", () => {
    expect(verifySignature(body, signBody(body, ""), "")).toBe(false);
  });
});

describe("parsePushEvent", () => {
  test("reads the fixture", () => {
    expect(parsePushEvent(push)).toEqual({
      repo: "Me/Site",
      branch: "main",
      defaultBranch: "main",
      deleted: false,
      commits: [
        {
          sha: "1f1b0b3b5c6a2e6b9a8a7f0c3e1d2b4a5c6d7e8f",
          message: "Add the contact form\n\nAlso fixes the footer.",
          author: "Bakdoolot",
          committed_at: "2026-12-13T08:02:11.000Z",
          url: "https://github.com/Me/Site/commit/1f1b0b3b5c6a2e6b9a8a7f0c3e1d2b4a5c6d7e8f",
        },
        {
          sha: "0d1a26e67d8f5eaf1f6ba5c57fc3c7d91ac0fd1c",
          message: "Fix typo",
          author: "Bakdoolot",
          committed_at: "2026-12-13T08:05:00.000Z",
          url: "https://github.com/Me/Site/commit/0d1a26e67d8f5eaf1f6ba5c57fc3c7d91ac0fd1c",
        },
      ],
    });
  });

  test("a ping is not a push", () => {
    expect(parsePushEvent(ping)).toBeNull();
  });

  test("a tag has no branch", () => {
    expect(parsePushEvent({ ...push, ref: "refs/tags/v1" })?.branch).toBeNull();
  });

  test("rejects a commit with a broken link", () => {
    const [first] = push.commits;
    expect(
      parsePushEvent({
        ...push,
        commits: [{ ...first, url: "javascript:alert(1)" }],
      }),
    ).toBeNull();
  });
});

describe("commitsForBranch", () => {
  const event = parsePushEvent(push)!;

  test("an empty project branch means the default branch", () => {
    expect(commitsForBranch(event, null)).toHaveLength(2);
    expect(commitsForBranch(event, "main")).toHaveLength(2);
  });

  test("ignores other branches, tags and deleted branches", () => {
    expect(commitsForBranch(event, "dev")).toEqual([]);
    expect(commitsForBranch({ ...event, branch: null }, null)).toEqual([]);
    expect(
      commitsForBranch({ ...event, deleted: true, commits: [] }, null),
    ).toEqual([]);
  });

  test("a push to a non-default branch counts for a project on that branch", () => {
    const dev = { ...event, branch: "dev" };
    expect(commitsForBranch(dev, null)).toEqual([]);
    expect(commitsForBranch(dev, "dev")).toHaveLength(2);
  });
});

describe("readPayload", () => {
  test("reads JSON and the form variant", () => {
    expect(readPayload(body, "application/json")).toEqual(push);
    const form = new URLSearchParams({ payload: body }).toString();
    expect(readPayload(form, "application/x-www-form-urlencoded")).toEqual(
      push,
    );
  });

  test("broken bodies give null", () => {
    expect(readPayload("{", "application/json")).toBeNull();
    expect(readPayload("a=1", "application/x-www-form-urlencoded")).toBeNull();
  });
});
