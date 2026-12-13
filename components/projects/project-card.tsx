"use client";

import Link from "next/link";
import { COLOR_CLASSES } from "@/lib/projects/labels";
import type { Project, ProjectStats } from "@/lib/projects/queries";
import { parseColor } from "@/lib/projects/schemas";
import { cn } from "@/lib/utils";
import { GithubIcon } from "./github-icon";
import { CardCommit } from "./project-github";
import { Deadline, Priority, Tags, TaskProgress } from "./project-meta";

type ProjectCardProps = {
  project: Project;
  stats: ProjectStats;
  /** Menu or button in the corner. */
  action?: React.ReactNode;
  className?: string;
};

export function ProjectCard({
  project,
  stats,
  action,
  className,
}: ProjectCardProps) {
  const color = parseColor(project.color);
  return (
    <article
      className={cn(
        "relative flex flex-col gap-2 overflow-hidden rounded-xl border bg-card py-2 pr-1 pl-4 text-card-foreground",
        className,
      )}
    >
      {color && (
        <span
          className={cn("absolute inset-y-0 left-0 w-1", COLOR_CLASSES[color])}
          aria-hidden
        />
      )}
      <div className="flex items-start gap-1">
        <div className="min-w-0 flex-1 py-2">
          <h3 className="leading-snug font-medium break-words">
            <Link
              href={`/projects/${project.id}`}
              draggable={false}
              // The link covers the card, so the whole card opens the project.
              className="outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-3 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset"
            >
              {project.title}
            </Link>
          </h3>
          {project.client && (
            <p className="truncate text-sm text-muted-foreground">
              {project.client}
            </p>
          )}
        </div>
        {/* Presses on the buttons must not start a drag. */}
        <div
          className="relative z-10 flex shrink-0"
          onMouseDown={(event) => event.stopPropagation()}
          onTouchStart={(event) => event.stopPropagation()}
        >
          {project.github_repo && (
            <a
              href={`https://github.com/${project.github_repo}`}
              target="_blank"
              rel="noreferrer"
              aria-label={`GitHub: ${project.github_repo}`}
              className="flex size-11 items-center justify-center rounded-lg text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <GithubIcon className="size-5" />
            </a>
          )}
          {action}
        </div>
      </div>
      <div className="flex flex-col gap-2 pr-3 pb-1 empty:hidden">
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <Priority project={project} />
          <Deadline project={project} />
        </div>
        <Tags tags={project.tags} />
        <TaskProgress stats={stats} />
        {project.github_repo && <CardCommit projectId={project.id} />}
      </div>
    </article>
  );
}
