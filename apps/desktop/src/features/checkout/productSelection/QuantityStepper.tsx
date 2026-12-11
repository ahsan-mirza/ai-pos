import { Box, Minus, Plus } from "lucide-react";
import { parseSellQuantity } from "../sellQuantity";

/** Large touch-friendly quantity control. Reuses sell-quantity validation. */
export function QuantityStepper({
  id,
  value,
  onChange,
  autoFocus = false,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  autoFocus?: boolean;
}) {
  const current = parseSellQuantity(value);
  const atMinimum = current === null || current <= 1;

  function step(delta: number) {
    const base = current ?? 1;
    const next = Math.min(9999, Math.max(1, base + delta));
    onChange(String(next));
  }

  return (
    <div>
      <span id={`${id}-label`} className="flex items-center gap-[0.5rem] text-[length:var(--pos-text-md)] font-semibold text-charcoal dark:text-zinc-100">
        <Box className="h-[1.125rem] w-[1.125rem] shrink-0 text-zinc-500 dark:text-zinc-400" aria-hidden="true" />
        Quantity
      </span>
      <div
        className="mt-[var(--pos-space-3)] flex select-none items-center justify-center gap-[var(--pos-space-3)]"
        role="group"
        aria-labelledby={`${id}-label`}
      >
        <button
          type="button"
          aria-label="Decrease quantity"
          disabled={atMinimum}
          onClick={() => step(-1)}
          className="control-focus flex h-[3.5rem] w-[3.5rem] items-center justify-center rounded-[var(--pos-radius-xl)] border border-zinc-200 bg-zinc-100 text-zinc-700 transition-colors hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
        >
          <Minus className="h-[1.25rem] w-[1.25rem]" aria-hidden="true" />
        </button>
        <input
          id={id}
          inputMode="numeric"
          autoComplete="off"
          autoFocus={autoFocus}
          aria-labelledby={`${id}-label`}
          value={value}
          onChange={(event) => onChange(event.target.value.replace(/\D/g, "").slice(0, 4))}
          className="control-focus h-[3.5rem] w-[5rem] rounded-[var(--pos-radius-xl)] border-2 border-primary bg-white text-center text-[length:var(--pos-text-2xl)] font-bold tabular-nums text-charcoal focus:outline-none dark:bg-zinc-950 dark:text-zinc-100"
        />
        <button
          type="button"
          aria-label="Increase quantity"
          onClick={() => step(1)}
          className="control-focus flex h-[3.5rem] w-[3.5rem] items-center justify-center rounded-[var(--pos-radius-xl)] border border-zinc-200 bg-zinc-100 text-zinc-700 transition-colors hover:bg-zinc-200 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
        >
          <Plus className="h-[1.25rem] w-[1.25rem]" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
