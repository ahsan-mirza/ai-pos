import { activePriceOptions, type MenuPriceOption } from "@ai-pos/shared-types";
import { PriceDisplay } from "./PriceDisplay";

export function PortionPriceList({
  options,
  currency,
}: {
  options: readonly MenuPriceOption[] | undefined;
  currency: string;
}) {
  const active = activePriceOptions(options);
  if (active.length < 2) {
    return <p className="text-sm text-zinc-500">Single selling price — no portions.</p>;
  }
  return (
    <ul className="space-y-2">
      {active.map((option) => (
        <li
          key={option.id}
          className="flex items-center justify-between gap-3 rounded-xl border border-zinc-200 px-3 py-2 text-sm dark:border-zinc-700"
        >
          <span className="min-w-0 truncate font-medium">{option.name}</span>
          <PriceDisplay cents={option.price_cents} currency={currency} className="font-semibold" />
        </li>
      ))}
    </ul>
  );
}
