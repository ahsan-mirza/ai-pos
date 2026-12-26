/** ISO 4217 codes are three letters. Anything else makes `Intl` throw and stop the screen. */
export function currencyCode(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const code = value.trim().toUpperCase();
  return /^[A-Z]{3}$/.test(code) ? code : null;
}

export function formatMoney(cents: number, currency: string, locale?: string): string {
  const amount = Number.isFinite(cents) ? cents : 0;
  const code = currencyCode(currency);
  if (code) {
    try {
      return new Intl.NumberFormat(locale, {
        style: "currency",
        currency: code,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(amount / 100);
    } catch {
      // An unknown three-letter code still needs a readable amount.
    }
  }
  const plain = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount / 100);
  return code ? `${code} ${plain}` : plain;
}

export function lineTaxCents(unitPriceCents: number, quantity: number, taxRateBps: number): number {
  return Math.round((unitPriceCents * quantity * taxRateBps) / 10_000);
}

export function isValidImei(value: string): boolean {
  if (!/^\d{15}$/.test(value)) return false;
  let total = 0;
  for (let index = 0; index < value.length; index += 1) {
    const fromRight = value.length - 1 - index;
    const char = value[fromRight];
    if (char === undefined) return false;
    let digit = Number(char);
    if (index % 2 === 1) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    total += digit;
  }
  return total % 10 === 0;
}
