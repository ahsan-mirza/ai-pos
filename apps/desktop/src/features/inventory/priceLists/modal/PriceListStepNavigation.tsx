import { Check } from "lucide-react";
import { PRICE_LIST_STEPS, stepIndex, type PriceListModalStep } from "./priceListProfile";

export function PriceListStepNavigation({
  step,
  furthest,
  onSelect,
}: {
  step: PriceListModalStep;
  furthest: PriceListModalStep;
  onSelect: (step: PriceListModalStep) => void;
}) {
  const current = stepIndex(step);
  const max = stepIndex(furthest);
  return (
    <nav aria-label="Price list steps" className="space-y-2">
      {PRICE_LIST_STEPS.map((item, index) => {
        const active = item.id === step;
        const reachable = index <= max;
        const done = index < current;
        return (
          <button
            key={item.id}
            type="button"
            disabled={!reachable}
            onClick={() => onSelect(item.id)}
            className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2 text-start transition ${
              active
                ? "bg-primary/10 text-primary ring-1 ring-primary/30"
                : reachable
                  ? "text-zinc-700 hover:bg-zinc-50 dark:text-zinc-200 dark:hover:bg-zinc-900"
                  : "cursor-not-allowed text-zinc-400"
            }`}
          >
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                active ? "bg-primary text-white" : done ? "bg-emerald-500 text-white" : "bg-zinc-200 text-zinc-600 dark:bg-zinc-700 dark:text-zinc-200"
              }`}
            >
              {done ? <Check className="h-4 w-4" aria-hidden="true" /> : index + 1}
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold">{item.label}</span>
              <span className="block text-xs opacity-70">{item.blurb}</span>
            </span>
          </button>
        );
      })}
    </nav>
  );
}
