import { formatMoney } from "@ai-pos/shared-types";
import { Minus, Plus, Trash2 } from "lucide-react";
import type { ReactNode } from "react";

export function TableOrderLine({
  name,
  portion,
  detail,
  unitPriceCents,
  quantity,
  lineTotalCents,
  currency,
  statusBadge,
  seatLabel,
  footnotes,
  busy,
  canDecrease,
  canIncrease,
  decreaseLabel,
  onDecrease,
  onIncrease,
  onRemove,
}: {
  name: string;
  portion?: string | null;
  detail?: string | null;
  unitPriceCents: number;
  quantity: number;
  lineTotalCents: number;
  currency: string;
  statusBadge?: ReactNode;
  seatLabel?: string | null;
  footnotes?: ReactNode;
  busy?: boolean;
  canDecrease: boolean;
  canIncrease: boolean;
  decreaseLabel: string;
  onDecrease: () => void;
  onIncrease: () => void;
  onRemove: () => void;
}) {
  return (
    <li className="rounded-2xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-sm dark:border-white/[0.06] dark:bg-[#1A191D]">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-semibold">{name}</p>
          {portion ? <p className="text-xs text-zinc-600 dark:text-zinc-300">{portion}</p> : null}
          {detail ? <p className="text-xs text-zinc-500 dark:text-white/50">{detail}</p> : null}
          <p className="mt-1 text-xs text-zinc-500 dark:text-white/50">
            {formatMoney(unitPriceCents, currency)} × {quantity}
          </p>
        </div>
        <span className="text-right">
          <span className="block text-[0.625rem] font-semibold uppercase tracking-wide text-zinc-500 dark:text-white/50">Line total</span>
          <span className="block font-bold tabular-nums">{formatMoney(lineTotalCents, currency)}</span>
        </span>
      </div>
      <div className="mt-2 flex items-center gap-2">
        <button
          type="button"
          aria-label={decreaseLabel}
          disabled={busy || !canDecrease}
          onClick={onDecrease}
          className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-zinc-200/80 disabled:opacity-40 dark:bg-white/10"
        >
          <Minus size={16} aria-hidden="true" />
        </button>
        <span className="min-w-8 text-center text-base font-semibold tabular-nums text-zinc-800 dark:text-white">{quantity}</span>
        <button
          type="button"
          aria-label={`Increase ${name}`}
          disabled={busy || !canIncrease}
          onClick={onIncrease}
          className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-zinc-200/80 disabled:opacity-40 dark:bg-white/10"
        >
          <Plus size={16} aria-hidden="true" />
        </button>
        <button
          type="button"
          disabled={busy}
          aria-label={`Remove ${name}`}
          onClick={onRemove}
          className="ml-auto inline-flex h-11 w-11 items-center justify-center rounded-full text-zinc-500 hover:text-red-600 disabled:opacity-40"
        >
          <Trash2 size={16} aria-hidden="true" />
        </button>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-white/50">
        {statusBadge}
        {seatLabel ? <span className="rounded-full bg-zinc-200/70 px-2 py-0.5 dark:bg-white/10">{seatLabel}</span> : null}
      </div>
      {footnotes}
    </li>
  );
}
