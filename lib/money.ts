const NBSP = " ";
// Numbers come from the API as JS numbers, so stay where they are exact.
const MAX_AMOUNT = Number.MAX_SAFE_INTEGER;

/** 35000 → "35 000". Spaces do not break across lines. */
export function formatNumber(amount: number): string {
  const digits = Math.abs(Math.trunc(amount))
    .toString()
    .replace(/\B(?=(\d{3})+$)/g, NBSP);
  return amount <= -1 ? `−${digits}` : digits;
}

/** 35000 → "35 000 сом" */
export function formatMoney(amount: number): string {
  return `${formatNumber(amount)}${NBSP}сом`;
}

/**
 * Reads whole soms typed by hand: "35 000", "35000 сом".
 * Returns null for anything else, including fractions, zero and negatives.
 */
export function parseMoney(input: string): number | null {
  const digits = input.replace(/\s/g, "").replace(/сом$/i, "");
  if (!/^\d+$/.test(digits)) return null;
  const amount = Number(digits);
  return amount > 0 && amount <= MAX_AMOUNT ? amount : null;
}
