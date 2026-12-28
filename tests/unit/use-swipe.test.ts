import { act, renderHook } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { useSwipe } from "@/components/tasks/use-swipe";

type Point = { x: number; y: number; t: number };

function gesture(points: Point[], pointerType = "touch") {
  const onRight = vi.fn();
  const onLeft = vi.fn();
  const { result } = renderHook(() => useSwipe({ onRight, onLeft }));
  const event = ({ x, y, t }: Point) =>
    ({
      pointerType,
      pointerId: 1,
      clientX: x,
      clientY: y,
      timeStamp: t,
    }) as React.PointerEvent;
  const [first, ...rest] = points;
  act(() => result.current.handlers.onPointerDown(event(first!)));
  for (const point of rest) {
    act(() => result.current.handlers.onPointerMove(event(point)));
  }
  act(() => result.current.handlers.onPointerUp());
  return { onRight, onLeft };
}

const sideways = (dx: number, startAt = 0): Point[] => [
  { x: 100, y: 100, t: 0 },
  { x: 100 + dx / 4, y: 101, t: startAt + 20 },
  { x: 100 + dx / 2, y: 102, t: startAt + 40 },
  { x: 100 + dx, y: 102, t: startAt + 60 },
];

describe("useSwipe", () => {
  test("a quick move right is done, left is move", () => {
    expect(gesture(sideways(120)).onRight).toHaveBeenCalledOnce();
    expect(gesture(sideways(-120)).onLeft).toHaveBeenCalledOnce();
  });

  test("a short move does nothing", () => {
    const { onRight, onLeft } = gesture(sideways(50));
    expect(onRight).not.toHaveBeenCalled();
    expect(onLeft).not.toHaveBeenCalled();
  });

  test("a vertical move is a scroll", () => {
    const { onRight } = gesture([
      { x: 100, y: 100, t: 0 },
      { x: 104, y: 130, t: 20 },
      { x: 190, y: 200, t: 40 },
    ]);
    expect(onRight).not.toHaveBeenCalled();
  });

  test("a long press and then a drag sideways is not a swipe", () => {
    // The finger rests 300 ms, then moves: dnd-kit's drag in Неделя.
    const { onRight, onLeft } = gesture(sideways(150, 300));
    expect(onRight).not.toHaveBeenCalled();
    expect(onLeft).not.toHaveBeenCalled();
  });

  test("a mouse never swipes", () => {
    expect(gesture(sideways(120), "mouse").onRight).not.toHaveBeenCalled();
  });
});
