"use client";

import {
  HandCoins,
  Lightbulb,
  ListTodo,
  Plus,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { parseTab } from "@/lib/projects/filters";
import type { BoardStatus } from "@/lib/projects/labels";
import { DESKTOP_QUERY } from "@/lib/use-media-query";

const loadForm = () => import("@/components/projects/project-form-dialog");
const ProjectFormDialog = dynamic(
  () => loadForm().then((module) => module.ProjectFormDialog),
  { ssr: false },
);

/** The other types get their forms in later stages. */
const LATER = [
  { label: "Задача", icon: ListTodo },
  { label: "Расход", icon: TrendingDown },
  { label: "Доход", icon: TrendingUp },
  { label: "Долг", icon: HandCoins },
];

const itemClass = "h-14 justify-start gap-3 px-4 text-base";

/** Floating add button: the project form on the board, a menu elsewhere. */
export function Fab() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [status, setStatus] = useState<BoardStatus>("idea");

  function openForm(next: BoardStatus) {
    setStatus(next);
    setMenuOpen(false);
    setFormOpen(true);
  }

  function add() {
    if (pathname !== "/projects") {
      setMenuOpen(true);
      return;
    }
    // On a phone the project goes to the open tab; on a PC all columns are open.
    const isDesktop = window.matchMedia(DESKTOP_QUERY).matches;
    openForm(
      isDesktop
        ? "idea"
        : parseTab(new URLSearchParams(window.location.search)),
    );
  }

  return (
    <>
      <Button
        size="icon"
        aria-label="Добавить"
        className="fixed right-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-40 size-14 rounded-full shadow-lg md:right-8 md:bottom-8"
        // Starts the download before the tap ends.
        onPointerEnter={() => void loadForm()}
        onClick={add}
      >
        <Plus className="size-6" aria-hidden />
      </Button>

      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="rounded-t-xl pb-[env(safe-area-inset-bottom)] md:mx-auto md:max-w-md"
        >
          <SheetHeader className="pb-0">
            <SheetTitle>Добавить</SheetTitle>
            <SheetDescription>
              Пока только проекты. Остальное появится позже.
            </SheetDescription>
          </SheetHeader>
          <div className="flex flex-col px-2 pb-4">
            <Button
              variant="ghost"
              className={itemClass}
              onClick={() => openForm("idea")}
            >
              <Lightbulb className="size-5" aria-hidden />
              Идея проекта
            </Button>
            {LATER.map(({ label, icon: Icon }) => (
              <Button
                key={label}
                variant="ghost"
                className={itemClass}
                disabled
              >
                <Icon className="size-5" aria-hidden />
                {label}
              </Button>
            ))}
          </div>
        </SheetContent>
      </Sheet>

      {formOpen && (
        <ProjectFormDialog open onOpenChange={setFormOpen} status={status} />
      )}
    </>
  );
}
