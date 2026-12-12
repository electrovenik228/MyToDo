"use client";

import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  ChevronDown,
  EllipsisVertical,
  ExternalLink,
  FolderX,
  Pencil,
  Trash2,
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { LoadError } from "@/components/load-error";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatMoney } from "@/lib/money";
import {
  BOARD_STATUSES,
  COLOR_CLASSES,
  STATUS_LABELS,
  TYPE_LABELS,
} from "@/lib/projects/labels";
import { useMoveProject } from "@/lib/projects/mutations";
import {
  NO_STATS,
  useProjects,
  useProjectStats,
  type Project,
} from "@/lib/projects/queries";
import { parseColor, parseLinks } from "@/lib/projects/schemas";
import { cn } from "@/lib/utils";
import { DeleteDialog } from "./delete-dialog";
import { GithubIcon } from "./github-icon";
import { Deadline, Priority, Tags } from "./project-meta";
import { ProjectMoney } from "./project-money";
import { ProjectTasks } from "./project-tasks";
import { ProjectsSkeleton } from "./projects-skeleton";
import { StatusHistory } from "./status-history";

const ProjectFormDialog = dynamic(
  () =>
    import("./project-form-dialog").then((module) => module.ProjectFormDialog),
  { ssr: false },
);
const Markdown = dynamic(() =>
  import("./markdown").then((module) => module.Markdown),
);

const menuItemClass = "min-h-11 px-3 text-base";

export function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: projects, isError, refetch } = useProjects();
  if (!projects) {
    return isError ? (
      <LoadError onRetry={() => void refetch()} />
    ) : (
      <ProjectsSkeleton />
    );
  }
  const project = projects.find((item) => item.id === id);
  if (!project) {
    return (
      <EmptyState
        icon={FolderX}
        title="Проект не найден"
        hint="Возможно, он удалён."
      >
        <Link
          href="/projects"
          className={buttonVariants({ className: "h-11 px-4" })}
        >
          К проектам
        </Link>
      </EmptyState>
    );
  }
  return <ProjectDetails project={project} />;
}

function ProjectDetails({ project }: { project: Project }) {
  const { data: allStats } = useProjectStats();
  const stats = allStats?.[project.id] ?? NO_STATS;
  return (
    <>
      <ProjectHeader project={project} />
      <Tabs defaultValue="about">
        <TabsList className="mb-2 h-11! w-full md:w-fit">
          {[
            ["about", "Описание"],
            ["tasks", "Задачи"],
            ["money", "Деньги"],
            ["github", "GitHub"],
          ].map(([value, label]) => (
            <TabsTrigger key={value} value={value} className="md:px-4">
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="about" className="text-base">
          <About project={project} />
        </TabsContent>
        <TabsContent value="tasks" className="text-base">
          <ProjectTasks projectId={project.id} stats={stats} />
        </TabsContent>
        <TabsContent value="money" className="text-base">
          <ProjectMoney projectId={project.id} stats={stats} />
        </TabsContent>
        <TabsContent value="github" className="text-base">
          <Github project={project} />
        </TabsContent>
      </Tabs>
    </>
  );
}

function ProjectHeader({ project }: { project: Project }) {
  const router = useRouter();
  const { moveToTop, archive, restore } = useMoveProject();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const color = parseColor(project.color);
  const isArchived = project.status === "archived";
  const back = isArchived ? "/projects/archive" : "/projects";

  return (
    <header className="mb-4">
      <Link
        href={back}
        className={buttonVariants({
          variant: "ghost",
          className: "-ml-2 h-11 px-2 text-muted-foreground",
        })}
      >
        <ArrowLeft aria-hidden />
        {isArchived ? "Архив" : "Проекты"}
      </Link>
      {color && (
        <div
          className={cn("mt-2 h-1.5 rounded-full", COLOR_CLASSES[color])}
          aria-hidden
        />
      )}
      <h1 className="mt-3 text-2xl font-semibold tracking-tight break-words">
        {project.title}
      </h1>
      <p className="mt-1 text-muted-foreground">
        {[TYPE_LABELS[project.type], project.client]
          .filter(Boolean)
          .join(" · ")}
      </p>
      <div className="mt-3 flex items-center gap-2">
        {isArchived ? (
          <Button
            variant="outline"
            className="h-11 px-3"
            onClick={() => void restore(project.id)}
          >
            <ArchiveRestore aria-hidden />
            Вернуть из архива
          </Button>
        ) : (
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="outline"
                  className="h-11 px-3"
                  aria-label={`Статус: ${STATUS_LABELS[project.status]}`}
                />
              }
            >
              {STATUS_LABELS[project.status]}
              <ChevronDown aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-56">
              {BOARD_STATUSES.map((status) => (
                <DropdownMenuItem
                  key={status}
                  className={cn(
                    menuItemClass,
                    status === project.status && "text-brand",
                  )}
                  onClick={() => {
                    if (status !== project.status) {
                      moveToTop(project.id, status);
                    }
                  }}
                >
                  {STATUS_LABELS[status]}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        <Button
          variant="outline"
          className="h-11 px-3"
          onClick={() => setEditing(true)}
        >
          <Pencil aria-hidden />
          Изменить
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="icon"
                className="size-11"
                aria-label="Ещё действия"
              />
            }
          >
            <EllipsisVertical aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            {!isArchived && (
              <DropdownMenuItem
                className={menuItemClass}
                onClick={() => archive(project.id)}
              >
                <Archive aria-hidden />В архив
              </DropdownMenuItem>
            )}
            <DropdownMenuItem
              variant="destructive"
              className={menuItemClass}
              onClick={() => setDeleting(true)}
            >
              <Trash2 aria-hidden />
              Удалить
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {editing && (
        <ProjectFormDialog open onOpenChange={setEditing} project={project} />
      )}
      <DeleteDialog
        project={project}
        open={deleting}
        onOpenChange={setDeleting}
        onDelete={() => router.replace(back)}
      />
    </header>
  );
}

function About({ project }: { project: Project }) {
  const links = parseLinks(project.links);
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        {project.summary && (
          <p className="break-words whitespace-pre-line">{project.summary}</p>
        )}
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          <Priority project={project} />
          <Deadline project={project} />
          {project.budget && <span>Бюджет: {formatMoney(project.budget)}</span>}
        </div>
        <Tags tags={project.tags} />
        {links.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {links.map(({ title, url }, index) => (
              <li key={index} className="max-w-full">
                <a
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  className={buttonVariants({
                    variant: "outline",
                    className: "h-11 max-w-full px-3",
                  })}
                >
                  <ExternalLink aria-hidden />
                  <span className="truncate">
                    {title || new URL(url).hostname}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
      {project.description_md ? (
        <Markdown>{project.description_md}</Markdown>
      ) : (
        <p className="text-muted-foreground">
          Описания пока нет. Добавь его кнопкой «Изменить».
        </p>
      )}
      <StatusHistory projectId={project.id} />
    </div>
  );
}

function Github({ project }: { project: Project }) {
  return (
    <div className="flex flex-col items-start gap-4">
      {project.github_repo ? (
        <a
          href={`https://github.com/${project.github_repo}`}
          target="_blank"
          rel="noreferrer"
          className={buttonVariants({
            variant: "outline",
            className: "h-11 max-w-full px-3",
          })}
        >
          <GithubIcon className="size-4" />
          <span className="truncate">{project.github_repo}</span>
        </a>
      ) : (
        <p>Репозиторий не указан. Добавь его кнопкой «Изменить».</p>
      )}
      <p className="text-muted-foreground">
        Последние коммиты: появится на этапе 4.
      </p>
    </div>
  );
}
