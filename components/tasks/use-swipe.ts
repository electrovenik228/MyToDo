"use client";

import { useRef, useState } from "react";

/** How far a finger must travel to count as a swipe. */
export const SWIPE_DISTANCE = 80;
/** Movement before we decide whether it is a swipe or a scroll. */
const SLOP = 10;
/**
 * A finger that stays still this long is a long press: from then on the gesture
 * belongs to dnd-kit (TouchSensor starts a drag at 250 ms), never to the swipe.
 */
const HOLD_MS = 200;

type SwipeHandlers = {
  onPointerDown: (event: React.PointerEvent) => void;
  onPointerMove: (event: React.PointerEvent) => void;
  onPointerUp: () => void;
  onPointerCancel: () => void;
};

/**
 * Horizontal swipe for touch only; a mouse uses the checkbox and the menu.
 * The element needs `touch-action: pan-y`: the page still scrolls vertically, and
 * horizontal movement comes to us. A swipe must start moving within HOLD_MS; a
 * finger held still is a long press, and a drag in Неделя does not also swipe.
 */
export function useSwipe({
  onRight,
  onLeft,
}: {
  onRight: () => void;
  onLeft: () => void;
}): { offset: number; handlers: SwipeHandlers } {
  const start = useRef<{
    x: number;
    y: number;
    id: number;
    at: number;
  } | null>(null);
  const direction = useRef<"x" | "y" | "hold" | null>(null);
  const [offset, setOffsetState] = useState(0);
  // The last move may not have rendered yet when the finger lifts.
  const latest = useRef(0);
  const setOffset = (value: number) => {
    latest.current = value;
    setOffsetState(value);
  };

  const reset = () => {
    start.current = null;
    direction.current = null;
    setOffset(0);
  };

  return {
    offset,
    handlers: {
      onPointerDown: (event) => {
        if (event.pointerType !== "touch") return;
        start.current = {
          x: event.clientX,
          y: event.clientY,
          id: event.pointerId,
          at: event.timeStamp,
        };
        direction.current = null;
      },
      onPointerMove: (event) => {
        const from = start.current;
        if (!from || event.pointerId !== from.id) return;
        const dx = event.clientX - from.x;
        const dy = event.clientY - from.y;
        if (direction.current === null) {
          if (Math.abs(dx) < SLOP && Math.abs(dy) < SLOP) return;
          direction.current =
            event.timeStamp - from.at >= HOLD_MS
              ? "hold"
              : Math.abs(dx) > Math.abs(dy)
                ? "x"
                : "y";
        }
        if (direction.current === "x") {
          // A little resistance past the threshold.
          const limit = SWIPE_DISTANCE * 1.5;
          setOffset(Math.max(-limit, Math.min(limit, dx)));
        }
      },
      onPointerUp: () => {
        const final = latest.current;
        reset();
        if (final >= SWIPE_DISTANCE) onRight();
        else if (final <= -SWIPE_DISTANCE) onLeft();
      },
      onPointerCancel: reset,
    },
  };
}
