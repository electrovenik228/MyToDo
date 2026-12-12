"use client";

import { Monitor, Moon, Sun, type LucideIcon } from "lucide-react";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";

const THEMES = ["light", "dark", "system"] as const;
type ThemeName = (typeof THEMES)[number];

const OPTIONS: Record<ThemeName, { label: string; icon: LucideIcon }> = {
  light: { label: "Светлая тема", icon: Sun },
  dark: { label: "Тёмная тема", icon: Moon },
  system: { label: "Тема системы", icon: Monitor },
};

const subscribe = () => () => {};

/** Current theme with a step through light → dark → system. */
export function useThemeCycle() {
  const { theme, setTheme } = useTheme();
  // The saved theme is unknown on the server: render "system" until hydrated.
  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const current: ThemeName =
    (hydrated && THEMES.find((name) => name === theme)) || "system";
  const next = THEMES[(THEMES.indexOf(current) + 1) % THEMES.length];

  return { ...OPTIONS[current], cycle: () => setTheme(next) };
}
