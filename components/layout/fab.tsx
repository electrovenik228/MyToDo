import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Floating add button. Opens the quick-add sheet in a later stage. */
export function Fab() {
  return (
    <Button
      size="icon"
      aria-label="Добавить"
      className="fixed right-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-40 size-14 rounded-full shadow-lg md:right-8 md:bottom-8"
    >
      <Plus className="size-6" aria-hidden />
    </Button>
  );
}
