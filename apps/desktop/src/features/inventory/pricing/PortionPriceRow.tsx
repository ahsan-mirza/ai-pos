import { ChevronDown, ChevronUp, GripVertical, Trash2 } from "lucide-react";
import type { PriceDraft } from "@ai-pos/shared-types";
import { control } from "../ui";
import { PortionChangeBadge } from "./PortionChangeBadge";
import type { PortionChangeKind } from "./portionPriceHelpers";

const ROW_GRID =
  "lg:grid-cols-[minmax(12rem,2fr)_minmax(9rem,11rem)_6.5rem_3.5rem_auto]";

export function PortionActiveSwitch({
  checked,
  disabled,
  label,
  onChange,
}: {
  checked: boolean;
  disabled?: boolean;
  label: string;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-11 w-[3rem] shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-50 ${
        checked ? "bg-primary" : "bg-zinc-300 dark:bg-zinc-600"
      }`}
    >
      <span
        className={`absolute h-[1.375rem] w-[1.375rem] rounded-full bg-white shadow transition-transform ${
          checked ? "translate-x-[1.4375rem]" : "translate-x-[0.1875rem]"
        }`}
      />
    </button>
  );
}

export function PortionPriceRow({
  draft,
  index,
  currency,
  changeKind,
  nameError,
  priceError,
  canMoveUp,
  canMoveDown,
  canRemove,
  disabled,
  onChange,
  onMove,
  onRemove,
}: {
  draft: PriceDraft;
  index: number;
  currency: string;
  changeKind: PortionChangeKind;
  nameError?: string;
  priceError?: string;
  canMoveUp: boolean;
  canMoveDown: boolean;
  canRemove: boolean;
  disabled?: boolean;
  onChange: (part: Partial<PriceDraft>) => void;
  onMove: (direction: -1 | 1) => void;
  onRemove: () => void;
}) {
  const rowLabel = `Portion ${index + 1}`;
  return (
    <div className={`grid grid-cols-1 gap-3 border-b border-zinc-100 py-3 last:border-b-0 dark:border-zinc-800 lg:items-start lg:gap-3 ${ROW_GRID}`}>
      <div className="flex min-w-0 items-start gap-2">
        <span className="mt-2.5 hidden shrink-0 text-zinc-400 lg:inline-flex" aria-hidden="true">
          <GripVertical className="h-4 w-4" />
        </span>
        <label className="min-w-0 flex-1 text-sm">
          <span className="mb-1 block font-medium text-zinc-500 lg:sr-only">
            Portion name <span className="text-primary-600">*</span>
          </span>
          <input
            className={`${control} min-w-0 overflow-x-auto`}
            aria-label={`${rowLabel} name`}
            aria-invalid={nameError ? true : undefined}
            value={draft.name}
            disabled={disabled}
            onChange={(event) => onChange({ name: event.target.value })}
          />
          {nameError ? (
            <span role="alert" className="mt-1 block text-xs font-medium text-red-700 dark:text-red-300">
              {nameError}
            </span>
          ) : null}
        </label>
      </div>

      <label className="min-w-0 text-sm">
        <span className="mb-1 block font-medium text-zinc-500 lg:sr-only">
          Price <span className="text-primary-600">*</span>
        </span>
        <span
          className={`flex h-11 min-w-0 overflow-hidden rounded-xl border bg-white dark:bg-zinc-900 ${
            priceError ? "border-red-400" : "border-zinc-300 dark:border-zinc-700"
          }`}
        >
          <span className="inline-flex shrink-0 items-center border-e border-zinc-200 bg-zinc-50 px-2.5 text-xs font-semibold text-zinc-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
            {currency}
          </span>
          <input
            className="box-border h-full min-w-0 flex-1 border-0 bg-transparent px-3 text-sm tabular-nums outline-none focus-visible:ring-0"
            aria-label={`${rowLabel} price`}
            aria-invalid={priceError ? true : undefined}
            inputMode="decimal"
            value={draft.price}
            disabled={disabled}
            onChange={(event) => onChange({ price: event.target.value })}
          />
        </span>
        {priceError ? (
          <span role="alert" className="mt-1 block text-xs font-medium text-red-700 dark:text-red-300">
            {priceError}
          </span>
        ) : null}
      </label>

      <div className="text-sm">
        <span className="mb-1 block font-medium text-zinc-500 lg:sr-only">Change</span>
        <div className="flex h-11 items-center">
          <PortionChangeBadge kind={changeKind} />
        </div>
      </div>

      <div className="text-sm">
        <span className="mb-1 block font-medium text-zinc-500 lg:sr-only">Active</span>
        <div className="flex h-11 items-center">
          <PortionActiveSwitch
            checked={draft.active !== false}
            disabled={disabled}
            label={`${rowLabel} active`}
            onChange={(active) => onChange({ active })}
          />
        </div>
      </div>

      <div className="flex h-11 items-center gap-1">
        <button
          type="button"
          className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-zinc-600 hover:bg-zinc-100 disabled:opacity-40 dark:text-zinc-300 dark:hover:bg-white/10"
          aria-label={`Move ${rowLabel} up`}
          disabled={disabled || !canMoveUp}
          onClick={() => onMove(-1)}
        >
          <ChevronUp size={16} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-zinc-600 hover:bg-zinc-100 disabled:opacity-40 dark:text-zinc-300 dark:hover:bg-white/10"
          aria-label={`Move ${rowLabel} down`}
          disabled={disabled || !canMoveDown}
          onClick={() => onMove(1)}
        >
          <ChevronDown size={16} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-zinc-600 hover:bg-red-50 hover:text-red-700 disabled:opacity-40 dark:text-zinc-300 dark:hover:bg-red-500/10"
          aria-label={`Remove ${rowLabel}`}
          disabled={disabled || !canRemove}
          onClick={onRemove}
        >
          <Trash2 size={16} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export { ROW_GRID as PORTION_PRICE_ROW_GRID };
