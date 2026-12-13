import { NextResponse, type NextRequest } from "next/server";
import { getGithubEnv } from "@/lib/env";
import { sameRepo } from "@/lib/github/repo";
import { saveCommits } from "@/lib/github/sync";
import {
  commitsForBranch,
  parsePushEvent,
  readPayload,
  verifySignature,
} from "@/lib/github/webhook";
import { createAdminClient } from "@/lib/supabase/admin";

// GitHub waits 10 s; this route only writes to the database.
export const maxDuration = 10;

const reply = (status: number, result: string) =>
  NextResponse.json({ result }, { status });

/** Push events from GitHub (SPEC 7.1 step 4). No session: the signature is the check. */
export async function POST(request: NextRequest) {
  const { webhookSecret } = getGithubEnv();
  if (!webhookSecret) {
    console.error("[github] GITHUB_WEBHOOK_SECRET is not set");
    return reply(401, "unauthorized");
  }
  const body = await request.text();
  const signature = request.headers.get("x-hub-signature-256");
  if (!verifySignature(body, signature, webhookSecret)) {
    return reply(401, "unauthorized");
  }

  const event = request.headers.get("x-github-event");
  if (event === "ping") return reply(200, "pong");
  if (event !== "push") return reply(200, "ignored");

  const push = parsePushEvent(
    readPayload(body, request.headers.get("content-type")),
  );
  if (!push) return reply(400, "bad payload");

  try {
    const db = createAdminClient();
    const { data: projects } = await db
      .from("projects")
      .select("id, user_id, github_repo, github_branch")
      .not("github_repo", "is", null)
      .throwOnError();
    let saved = 0;
    for (const project of projects) {
      if (!project.github_repo || !sameRepo(project.github_repo, push.repo)) {
        continue;
      }
      const commits = commitsForBranch(push, project.github_branch);
      if (commits.length === 0) continue;
      await saveCommits(db, project, project.github_repo, commits);
      await db
        .from("projects")
        .update({
          github_error: null,
          github_synced_at: new Date().toISOString(),
        })
        .eq("id", project.id)
        .throwOnError();
      saved += 1;
    }
    return reply(200, saved > 0 ? `saved for ${saved}` : "ignored");
  } catch {
    // 500 lets GitHub show the failed delivery and send it again.
    console.error("[github] could not save a push");
    return reply(500, "error");
  }
}
