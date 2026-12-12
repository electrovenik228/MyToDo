import { describe, expect, test } from "vitest";
import {
  indexInColumn,
  placeAt,
  POSITION_STEP,
  positionBetween,
  topPosition,
} from "@/lib/projects/position";

const column = [
  { id: "a", position: 0 },
  { id: "b", position: 100 },
  { id: "c", position: 200 },
];

describe("positionBetween", () => {
  test.each([
    [null, null, 0],
    [null, 100, 100 - POSITION_STEP],
    [100, null, 100 + POSITION_STEP],
    [100, 200, 150],
    [-1, 1, 0],
  ])("between %j and %j", (before, after, expected) => {
    expect(positionBetween(before, after)).toBe(expected);
  });

  test("gives up when there is no room", () => {
    expect(positionBetween(5, 5)).toBeNull();
    expect(positionBetween(5, 5 + 1e-7)).toBeNull();
  });
});

describe("placeAt", () => {
  test("changes only the moved card", () => {
    expect(placeAt(column, "x", 0)).toEqual([
      { id: "x", position: -POSITION_STEP },
    ]);
    expect(placeAt(column, "x", 2)).toEqual([{ id: "x", position: 150 }]);
    expect(placeAt(column, "x", 3)).toEqual([
      { id: "x", position: 200 + POSITION_STEP },
    ]);
    expect(placeAt([], "x", 0)).toEqual([{ id: "x", position: 0 }]);
  });

  test("renumbers the column when neighbours share a position", () => {
    const same = [
      { id: "a", position: 0 },
      { id: "b", position: 0 },
    ];
    expect(placeAt(same, "x", 1)).toEqual([
      { id: "a", position: 0 },
      { id: "x", position: POSITION_STEP },
      { id: "b", position: 2 * POSITION_STEP },
    ]);
  });

  test("the order survives hundreds of drops into one place", () => {
    let items = [
      { id: "top", position: 0 },
      { id: "bottom", position: POSITION_STEP },
    ];
    const expected = ["top", "bottom"];
    let renumbered = 0;
    for (let i = 0; i < 300; i++) {
      const id = `x${i}`;
      const changes = placeAt(items, id, 1);
      if (changes.length > 1) renumbered++;
      const saved = new Map(changes.map((c) => [c.id, c.position]));
      items = [...items, { id, position: 0 }]
        .map((item) => ({
          ...item,
          position: saved.get(item.id) ?? item.position,
        }))
        .sort((a, b) => a.position - b.position);
      expected.splice(1, 0, id);
      expect(items.map((item) => item.id)).toEqual(expected);
    }
    expect(renumbered).toBeGreaterThan(0);
  });
});

test("topPosition is above every card", () => {
  expect(topPosition([])).toBe(0);
  expect(topPosition(column)).toBe(-POSITION_STEP);
});

describe("indexInColumn with hidden cards", () => {
  // Only "a" and "c" pass the filter; "b" between them is hidden.
  test.each([
    [0, 0], // before "a"
    [1, 1], // after "a", still above the hidden "b"
    [2, 3], // after "c"
  ])("visible place %d is index %d", (visibleIndex, expected) => {
    expect(indexInColumn(column, ["a", "c"], visibleIndex)).toBe(expected);
  });

  test("nothing visible: the top", () => {
    expect(indexInColumn(column, [], 0)).toBe(0);
  });

  test("dropping above the first visible card keeps hidden cards above", () => {
    expect(indexInColumn(column, ["c"], 0)).toBe(2);
  });
});
