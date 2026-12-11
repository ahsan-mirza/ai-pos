import type { MenuPriceOption } from "@ai-pos/shared-types";
import { Layers } from "lucide-react";
import { PortionOptionCard } from "./PortionOptionCard";

export function PortionSelector({
  options,
  selectedId,
  currency,
  onSelect,
  required = true,
}: {
  options: readonly MenuPriceOption[];
  selectedId: string | null;
  currency: string;
  onSelect: (optionId: string) => void;
  required?: boolean;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-[var(--pos-space-3)] flex w-full min-w-0 items-center gap-[0.5rem]">
        <span className="flex min-w-0 flex-1 items-center gap-[0.5rem] text-[length:var(--pos-text-md)] font-semibold text-charcoal dark:text-zinc-100">
          <Layers className="h-[1.125rem] w-[1.125rem] shrink-0 text-zinc-500 dark:text-zinc-400" aria-hidden="true" />
          Portion Size
        </span>
        {required ? (
          <span className="shrink-0 rounded-full bg-primary/10 px-[0.625rem] py-[0.25rem] text-[length:var(--pos-text-xs)] font-semibold uppercase tracking-wide text-primary">
            Required
          </span>
        ) : null}
      </legend>
      <div
        className="grid grid-cols-1 gap-[var(--pos-space-3)] min-[22rem]:grid-cols-2"
        role="radiogroup"
        aria-label="Portion size"
      >
        {options.map((option) => (
          <PortionOptionCard
            key={option.id}
            option={option}
            selected={option.id === selectedId}
            currency={currency}
            onSelect={() => onSelect(option.id)}
          />
        ))}
      </div>
    </fieldset>
  );
}
