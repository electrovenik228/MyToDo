export const POSITION_STEP = 1024;
/** Below this gap the column is renumbered, long before doubles run out. */
const MIN_GAP = 1e-6;

type Item = { id: string; position: number };

/** Midpoint between neighbours, or null when there is no room left. */
export function positionBetween(
  before: number | null,
  after: number | null,
): number | null {
  if (before === null && after === null) return 0;
  if (before === null) return after! - POSITION_STEP;
  if (after === null) return before + POSITION_STEP;
  if (after - before < MIN_GAP) return null;
  return before + (after - before) / 2;
}

/** Position that puts a card at the top of a column. */
export function topPosition(column: readonly Item[]): number {
  if (column.length === 0) return 0;
  return Math.min(...column.map(({ position }) => position)) - POSITION_STEP;
}

export type PositionChange = { id: string; position: number };

/**
 * Positions to save after `id` is put at `index` of `column`.
 * `column` is the whole target column in order, without the moved card.
 * Normally one change; the whole column when the neighbours are too close.
 */
export function placeAt(
  column: readonly Item[],
  id: string,
  index: number,
): PositionChange[] {
  const position = positionBetween(
    column[index - 1]?.position ?? null,
    column[index]?.position ?? null,
  );
  if (position !== null) return [{ id, position }];
  return column
    .map((item) => item.id)
    .toSpliced(index, 0, id)
    .map((itemId, i) => ({ id: itemId, position: i * POSITION_STEP }));
}

/**
 * Filters can hide cards. Turns the place among the visible cards into an index
 * of the whole column: right after the visible card above, or right before the
 * visible card below when the card is dropped first.
 */
export function indexInColumn(
  column: readonly Item[],
  visibleIds: readonly string[],
  visibleIndex: number,
): number {
  const above = visibleIds[visibleIndex - 1];
  if (above !== undefined) {
    return column.findIndex(({ id }) => id === above) + 1;
  }
  const below = visibleIds[visibleIndex];
  if (below !== undefined) return column.findIndex(({ id }) => id === below);
  return 0;
}
