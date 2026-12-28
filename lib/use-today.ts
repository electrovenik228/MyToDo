"use client";

import { useSyncExternalStore } from "react";
import { today } from "@/lib/dates";

/** How often an open screen checks whether Bishkek midnight has passed. */
const TICK_MS = 60_000;

function subscribe(onChange: () => void) {
  const timer = window.setInterval(onChange, TICK_MS);
  // Back from the background on a phone: the day may have changed meanwhile.
  document.addEventListener("visibilitychange", onChange);
  return () => {
    window.clearInterval(timer);
    document.removeEventListener("visibilitychange", onChange);
  };
}

/**
 * Today in Bishkek, or null while rendering on the server: the page must not bake
 * the build day in. A screen left open past midnight moves to the new day.
 */
export function useToday(): string | null {
  return useSyncExternalStore(
    subscribe,
    () => today(),
    () => null,
  );
}
