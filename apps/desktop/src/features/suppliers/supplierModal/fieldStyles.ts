export const supplierControl =
  "box-border h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100";

export const supplierControlInvalid = "border-red-400 focus-visible:ring-red-400/40";

export function supplierInputClass(invalid?: boolean): string {
  return `${supplierControl} ${invalid ? supplierControlInvalid : ""}`;
}
