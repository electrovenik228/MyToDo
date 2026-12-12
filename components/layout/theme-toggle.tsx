"use client";

import { Button } from "@/components/ui/button";
import { useThemeCycle } from "./use-theme-cycle";

export function ThemeToggle() {
  const { label, icon: Icon, cycle } = useThemeCycle();

  return (
    <Button
      variant="ghost"
      className="h-11 w-full justify-start gap-3 px-3 text-muted-foreground"
      onClick={cycle}
    >
      <Icon className="size-5" aria-hidden />
      {label}
    </Button>
  );
}
