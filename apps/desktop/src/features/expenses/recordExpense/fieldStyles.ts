/** Compact expense-modal field chrome — rem-based, touch-friendly. */
export const expenseControl =
  "box-border h-11 w-full rounded-xl border border-zinc-200 bg-white pl-10 pr-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100";

export const expenseControlInvalid = "border-red-400 focus-visible:ring-red-400/40";

export const expenseIconWell =
  "pointer-events-none absolute start-3 top-1/2 inline-flex h-5 w-5 -translate-y-1/2 items-center justify-center text-zinc-400";

export function expenseInputClass(invalid?: boolean): string {
  return `${expenseControl} ${invalid ? expenseControlInvalid : ""}`;
}
