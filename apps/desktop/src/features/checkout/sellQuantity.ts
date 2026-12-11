/** A whole selling quantity from a numeric field. Empty, zero, or text is not a quantity. */
export function parseSellQuantity(raw: string): number | null {
  if (!/^\d+$/.test(raw.trim())) return null;
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < 1 || value > 9999) return null;
  return value;
}

/** The first submit claims the dialog. A second call before release is ignored. */
export function claimSubmit(guard: { current: boolean }): boolean {
  if (guard.current) return false;
  guard.current = true;
  return true;
}

/** Lets a later, separate confirmation through after the cart refused the line. */
export function releaseSubmit(guard: { current: boolean }): void {
  guard.current = false;
}

/** Unit price in minor units times a validated quantity. Invalid quantity yields null. */
export function sellLineTotalCents(unitCents: number, rawQuantity: string): number | null {
  const count = parseSellQuantity(rawQuantity);
  if (count === null || !Number.isSafeInteger(unitCents) || unitCents < 0) return null;
  return unitCents * count;
}
