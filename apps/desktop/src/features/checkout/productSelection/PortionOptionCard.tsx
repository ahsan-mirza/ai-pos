import { formatMoney, type MenuPriceOption } from "@ai-pos/shared-types";
import { Check, Soup } from "lucide-react";

export function PortionOptionCard({
  option,
  selected,
  currency,
  onSelect,
}: {
  option: MenuPriceOption;
  selected: boolean;
  currency: string;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={`choice-control relative flex min-h-[4.5rem] w-full min-w-0 flex-col items-start gap-[0.375rem] rounded-[var(--pos-radius-xl)] px-[var(--pos-space-4)] py-[var(--pos-space-3)] text-left transition-colors ${
        selected
          ? "border-primary bg-primary/10 shadow-[inset_0_0_0_0.0625rem_var(--primary)]"
          : "border-zinc-200 bg-white dark:border-zinc-700 dark:bg-zinc-950"
      }`}
    >
      <span
        className={`absolute end-[0.75rem] top-[0.75rem] flex h-[1.5rem] w-[1.5rem] items-center justify-center rounded-full ${
          selected ? "bg-primary text-white" : "border border-zinc-300 bg-transparent dark:border-zinc-600"
        }`}
        aria-hidden="true"
      >
        {selected ? <Check size={14} strokeWidth={3} /> : null}
      </span>
      <span className={`flex h-[2.25rem] w-[2.25rem] items-center justify-center rounded-[var(--pos-radius-lg)] ${selected ? "bg-primary/15 text-primary" : "bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400"}`}>
        <Soup className="h-[1.125rem] w-[1.125rem]" aria-hidden="true" />
      </span>
      <span className="min-w-0 pe-[1.75rem] text-[length:var(--pos-text-md)] font-semibold leading-snug text-charcoal dark:text-zinc-100">
        {option.name}
      </span>
      <span className="tabular-nums text-[length:var(--pos-text-base)] font-medium text-zinc-600 dark:text-zinc-300">
        {formatMoney(option.price_cents, currency)}
      </span>
    </button>
  );
}
