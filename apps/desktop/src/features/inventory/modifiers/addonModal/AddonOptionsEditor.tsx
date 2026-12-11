import { Plus } from "lucide-react";
import {
  MODIFIER_OPTIONS_MAX,
  emptyOptionDraft,
  type OptionDraft,
} from "../modifierMetrics";
import { AddonOptionRow } from "./AddonOptionRow";

export function AddonOptionsEditor({
  options,
  currency,
  nameErrors,
  priceErrors,
  listError,
  onChange,
}: {
  options: OptionDraft[];
  currency: string;
  nameErrors?: Record<number, string>;
  priceErrors?: Record<number, string>;
  listError?: string;
  onChange: (next: OptionDraft[]) => void;
}) {
  function update(index: number, patch: Partial<OptionDraft>) {
    onChange(options.map((option, at) => (at === index ? { ...option, ...patch } : option)));
  }

  function move(from: number, to: number) {
    if (to < 0 || to >= options.length) return;
    const next = [...options];
    const row = next[from];
    if (!row) return;
    next.splice(from, 1);
    next.splice(to, 0, row);
    onChange(next);
  }

  const canAdd = options.length < MODIFIER_OPTIONS_MAX;

  return (
    <section className="space-y-3" data-addon-modal="options" id="addon-field-options">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-zinc-800 dark:text-zinc-100">Options</h3>
        <button
          type="button"
          disabled={!canAdd}
          onClick={() => onChange([...options, emptyOptionDraft()])}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-primary hover:bg-primary/10 disabled:opacity-40"
        >
          <Plus size={16} aria-hidden="true" />
          Add Option
        </button>
      </div>
      {listError ? <p className="text-xs font-medium text-red-700 dark:text-red-300">{listError}</p> : null}
      <div className="space-y-2">
        {options.map((option, index) => (
          <AddonOptionRow
            key={option.id ?? `new-${index}`}
            option={option}
            index={index}
            total={options.length}
            currency={currency}
            nameError={nameErrors?.[index]}
            priceError={priceErrors?.[index]}
            onChange={(patch) => update(index, patch)}
            onMove={move}
            onRemove={() => onChange(options.filter((_, at) => at !== index))}
          />
        ))}
      </div>
      {!canAdd ? (
        <p className="text-xs text-zinc-500">Maximum {MODIFIER_OPTIONS_MAX} options per group.</p>
      ) : null}
    </section>
  );
}
