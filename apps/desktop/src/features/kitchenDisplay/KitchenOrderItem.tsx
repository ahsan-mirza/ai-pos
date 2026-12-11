import { modifierSummary, type KitchenTicketItem } from "@ai-pos/shared-types";
import { KitchenItemStatus } from "./KitchenItemStatus";

export function KitchenOrderItem({
  item,
  amended,
  onMarkReady,
  canMarkReady,
}: {
  item: KitchenTicketItem;
  amended?: boolean;
  onMarkReady?: () => void;
  canMarkReady?: boolean;
}) {
  const voided = Boolean(item.voided_at);
  const ready = Boolean(item.ready_at);
  return (
    <li
      className={`rounded-xl px-2 py-1.5 ${amended ? "bg-amber-50 ring-1 ring-amber-300 dark:bg-amber-500/10 dark:ring-amber-500/40" : ""} ${
        voided ? "opacity-60" : ""
      }`}
      data-kds="order-item"
      data-amended={amended ? "true" : undefined}
    >
      <div className={`flex gap-2 text-[0.9375rem] leading-snug ${voided ? "line-through text-zinc-400" : "text-zinc-900 dark:text-zinc-50"}`}>
        <span className="min-w-[1.5rem] font-bold tabular-nums text-orange-600 dark:text-orange-300">{item.quantity}</span>
        <span className="min-w-0 flex-1 font-medium">{item.product_name}</span>
        {item.seat ? <span className="text-[0.6875rem] text-zinc-400">Seat {item.seat}</span> : null}
      </div>
      {item.combo_name ? <p className="ms-7 text-xs text-zinc-400">for {item.combo_name}</p> : null}
      {item.modifiers.length > 0 ? (
        <p className="ms-7 text-xs font-semibold text-zinc-500 dark:text-zinc-400">{modifierSummary(item.modifiers)}</p>
      ) : null}
      {item.note ? <p className="ms-7 text-xs italic text-zinc-600 dark:text-zinc-300">“{item.note}”</p> : null}
      {item.skip_recipe ? (
        <p className="ms-7 text-[0.6875rem] font-semibold uppercase tracking-wide text-zinc-400">No recipe consumption</p>
      ) : null}
      {amended ? (
        <p className="ms-7 mt-0.5 text-[0.6875rem] font-bold uppercase tracking-wide text-amber-700 dark:text-amber-300">Updated</p>
      ) : null}
      <div className="ms-7 mt-1 flex flex-wrap items-center gap-2">
        <KitchenItemStatus ready={ready} voided={voided} />
        {canMarkReady && !voided && !ready && onMarkReady ? (
          <button
            type="button"
            onClick={onMarkReady}
            className="inline-flex h-9 min-h-[2.25rem] items-center rounded-lg bg-emerald-500 px-3 text-xs font-semibold text-white"
          >
            Item ready
          </button>
        ) : null}
      </div>
    </li>
  );
}
