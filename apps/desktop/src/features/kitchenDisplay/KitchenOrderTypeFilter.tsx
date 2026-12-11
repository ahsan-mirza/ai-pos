import { Bike, ShoppingBag, UtensilsCrossed } from "lucide-react";
import type { OrderChannelFilter } from "./helpers";

const CHANNELS: { id: OrderChannelFilter; label: string; Icon?: typeof UtensilsCrossed }[] = [
  { id: "ALL", label: "All Orders" },
  { id: "DINE_IN", label: "Dine-in", Icon: UtensilsCrossed },
  { id: "TAKEAWAY", label: "Takeaway", Icon: ShoppingBag },
  { id: "DELIVERY", label: "Delivery", Icon: Bike },
];

export function KitchenOrderTypeFilter({
  value,
  counts,
  onChange,
}: {
  value: OrderChannelFilter;
  counts: Record<OrderChannelFilter, number>;
  onChange: (next: OrderChannelFilter) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2" data-kds="order-type-filter" role="tablist" aria-label="Order type">
      {CHANNELS.map(({ id, label, Icon }) => {
        const active = value === id;
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(id)}
            className={`inline-flex h-11 min-w-[7rem] items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold transition ${
              active
                ? "bg-orange-500 text-white shadow-sm shadow-orange-500/25"
                : "border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            }`}
          >
            {Icon ? <Icon className="h-3.5 w-3.5 shrink-0 opacity-80" aria-hidden="true" /> : null}
            <span>
              {label} ({counts[id]})
            </span>
          </button>
        );
      })}
    </div>
  );
}
