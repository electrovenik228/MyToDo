import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

/**
 * Checks X-Hub-Signature-256: "sha256=" + hex HMAC-SHA256 of the raw body.
 * The comparison takes the same time however many characters match.
 */
export function verifySignature(
  body: string,
  signature: string | null,
  secret: string,
): boolean {
  if (!signature || !secret) return false;
  const match = /^sha256=([0-9a-f]{64})$/i.exec(signature.trim());
  if (!match) return false;
  const expected = createHmac("sha256", secret).update(body, "utf8").digest();
  const received = Buffer.from(match[1], "hex");
  return (
    received.length === expected.length && timingSafeEqual(received, expected)
  );
}

/** Signature for a body; tests and the e2e use it to sign their payloads. */
export function signBody(body: string, secret: string): string {
  return `sha256=${createHmac("sha256", secret).update(body, "utf8").digest("hex")}`;
}

const pushSchema = z.object({
  ref: z.string(),
  deleted: z.boolean().optional(),
  repository: z.object({
    full_name: z.string().min(3),
    default_branch: z.string().min(1),
  }),
  commits: z
    .array(
      z.object({
        id: z.string().regex(/^[0-9a-f]{40}$/i),
        message: z.string(),
        timestamp: z.iso.datetime({ offset: true }),
        url: z.url({ protocol: /^https$/ }),
        author: z.object({ name: z.string() }),
      }),
    )
    .default([]),
});

export type PushCommit = {
  sha: string;
  message: string;
  author: string;
  committed_at: string;
  url: string;
};

export type PushEvent = {
  repo: string;
  /** null for a tag or anything else that is not a branch. */
  branch: string | null;
  defaultBranch: string;
  deleted: boolean;
  commits: PushCommit[];
};

/** Reads the body of a push event; null when it is not one. */
export function parsePushEvent(payload: unknown): PushEvent | null {
  const parsed = pushSchema.safeParse(payload);
  if (!parsed.success) return null;
  const { ref, deleted, repository, commits } = parsed.data;
  return {
    repo: repository.full_name,
    branch: ref.startsWith("refs/heads/")
      ? ref.slice("refs/heads/".length)
      : null,
    defaultBranch: repository.default_branch,
    deleted: deleted ?? false,
    commits: commits.map((commit) => ({
      sha: commit.id.toLowerCase(),
      message: commit.message,
      author: commit.author.name,
      committed_at: new Date(commit.timestamp).toISOString(),
      url: commit.url,
    })),
  };
}

/** Commits of a push that a project watching `branch` should save. Empty = ignore. */
export function commitsForBranch(
  event: PushEvent,
  projectBranch: string | null,
): PushCommit[] {
  if (event.deleted || event.branch === null) return [];
  const watched = projectBranch || event.defaultBranch;
  return event.branch === watched ? event.commits : [];
}

/**
 * GitHub sends JSON, or a form with a `payload` field when the webhook was added
 * by hand with the other content type.
 */
export function readPayload(body: string, contentType: string | null): unknown {
  try {
    if (contentType?.includes("application/x-www-form-urlencoded")) {
      const payload = new URLSearchParams(body).get("payload");
      return payload === null ? null : JSON.parse(payload);
    }
    return JSON.parse(body);
  } catch {
    return null;
  }
}
