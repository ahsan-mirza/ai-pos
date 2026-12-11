import { formatMoney, type Order } from "@ai-pos/shared-types";
import { formatSeatedDuration } from "@ai-pos/ui";
import { OrderNumberBadge } from "./OrderNumberBadge";

export function UnassignedOrderCard({
  order,
  currency,
  selected,
  kitchenPhase,
  serviceLabel,
  elapsedMinutes,
  onClick,
}: {
  order: Order;
  currency: string;
  selected: boolean;
  kitchenPhase: string | null;
  serviceLabel: string;
  elapsedMinutes: number;
  onClick: () => void;
}) {
  const lines = order.items.filter((item) => !item.voided_at).length;
  return (
    <button
      type="button"
      onClick={onClick}
      className={`min-h-[5.5rem] rounded-2xl border p-3 text-left transition-colors ${
        selected ? "border-primary ring-2 ring-primary/30" : "border-zinc-200 dark:border-white/10"
      }`}
    >
      <span className="flex items-start justify-between gap-2">
        <OrderNumberBadge number={order.number} displayTag={order.display_tag} size="md" />
        <span className="text-sm font-bold tabular-nums">{formatMoney(order.open_cents, currency)}</span>
      </span>
      <span className="mt-2 block text-sm font-semibold text-zinc-800 dark:text-zinc-100">
        {order.table_label ? `Table ${order.table_label}` : order.name || serviceLabel}
      </span>
      <span className="mt-1 block text-xs text-zinc-500 dark:text-white/50">
        {serviceLabel} · {lines} {lines === 1 ? "line" : "lines"} · {formatSeatedDuration(elapsedMinutes)}
        {kitchenPhase ? ` · Kitchen ${kitchenPhase}` : ""}
      </span>
    </button>
  );
}
