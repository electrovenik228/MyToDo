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
import { useState } from "react";
import { QuickAdd } from "@/components/tasks/quick-add";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { parseTab } from "@/lib/projects/filters";
import type { BoardStatus } from "@/lib/projects/labels";
import { DESKTOP_QUERY } from "@/lib/use-media-query";

const loadForm = () => import("@/components/projects/project-form-dialog");
const ProjectFormDialog = dynamic(
  () => loadForm().then((module) => module.ProjectFormDialog),
  { ssr: false },
);

/** In SPEC order; the money and debt forms come in later stages. */
const TABS = [
  { value: "task", label: "Задача", icon: ListTodo },
  { value: "expense", label: "Расход", icon: TrendingDown, later: true },
  { value: "income", label: "Доход", icon: TrendingUp, later: true },
  { value: "idea", label: "Идея проекта", icon: Lightbulb },
  { value: "debt", label: "Долг", icon: HandCoins, later: true },
] as const;

/** Floating add button: the project form on the board, the add sheet elsewhere. */
export function Fab() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [status, setStatus] = useState<BoardStatus>("idea");

  function openForm(next: BoardStatus) {
    setStatus(next);
    setMenuOpen(false);
    setFormOpen(true);
  }

  function add() {
    if (window.location.pathname !== "/projects") {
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
          className="rounded-t-xl pb-[env(safe-area-inset-bottom)] md:mx-auto md:max-w-lg"
        >
          <SheetHeader className="pb-0">
            <SheetTitle>Добавить</SheetTitle>
            <SheetDescription className="sr-only">
              Задача одной строкой или идея проекта
            </SheetDescription>
          </SheetHeader>
          <Tabs defaultValue="task" className="px-4 pb-4">
            <TabsList className="h-11! w-full justify-start overflow-x-auto">
              {TABS.map(({ value, label, icon: Icon, ...tab }) => (
                <TabsTrigger
                  key={value}
                  value={value}
                  disabled={"later" in tab}
                  className="flex-none px-3"
                >
                  <Icon aria-hidden />
                  {label}
                </TabsTrigger>
              ))}
            </TabsList>
            <TabsContent value="task" className="pt-2">
              <QuickAdd autoFocus onAdded={() => setMenuOpen(false)} />
            </TabsContent>
            <TabsContent value="idea" className="pt-2">
              <Button
                variant="outline"
                className="h-14 w-full justify-start gap-3 px-4 text-base"
                onClick={() => openForm("idea")}
              >
                <Lightbulb className="size-5" aria-hidden />
                Новая идея проекта
              </Button>
            </TabsContent>
          </Tabs>
        </SheetContent>
      </Sheet>

      {formOpen && (
        <ProjectFormDialog open onOpenChange={setFormOpen} status={status} />
      )}
    </>
  );
}
