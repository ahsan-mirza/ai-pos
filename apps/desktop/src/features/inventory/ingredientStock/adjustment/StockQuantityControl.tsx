import { Minus, Plus } from "lucide-react";

export function StockQuantityControl({
  value,
  unit,
  units,
  step = 1,
  onChange,
  onUnitChange,
  error,
}: {
  value: string;
  unit: string;
  units: readonly string[];
  step?: number;
  onChange: (value: string) => void;
  onUnitChange?: (unit: string) => void;
  error?: string;
}) {
  function bump(delta: number) {
    const current = Number(value);
    const next = (Number.isFinite(current) ? current : 0) + delta;
    onChange(String(Math.max(0, Math.round(next * 1000) / 1000)));
  }

  return (
    <div className="min-w-0">
      <label className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-200">
        Quantity <span className="text-primary">*</span>
      </label>
      <div
        className={`flex h-11 min-w-0 overflow-hidden rounded-xl border bg-white dark:bg-zinc-900 ${
          error ? "border-red-400" : "border-zinc-300 dark:border-zinc-700"
        }`}
      >
        <button
          type="button"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center border-e border-zinc-200 text-zinc-600 dark:border-zinc-700 dark:text-zinc-300"
          aria-label="Decrease quantity"
          onClick={() => bump(-step)}
        >
          <Minus className="h-4 w-4" aria-hidden="true" />
        </button>
        <input
          className="min-w-0 flex-1 border-0 bg-transparent px-2 text-center text-sm tabular-nums outline-none"
          inputMode="decimal"
          aria-label="Quantity"
          aria-invalid={error ? true : undefined}
          value={value}
          onChange={(event) => onChange(event.target.value.replace(/[^\d.]/g, ""))}
        />
        <button
          type="button"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center border-s border-zinc-200 text-zinc-600 dark:border-zinc-700 dark:text-zinc-300"
          aria-label="Increase quantity"
          onClick={() => bump(step)}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
        </button>
        <label className="inline-flex h-11 shrink-0 items-center border-s border-zinc-200 bg-zinc-50 px-2 dark:border-zinc-700 dark:bg-zinc-800">
          <span className="sr-only">Unit</span>
          <select
            className="h-11 bg-transparent text-sm font-semibold text-zinc-700 outline-none dark:text-zinc-200"
            value={unit}
            disabled={units.length <= 1 || !onUnitChange}
            onChange={(event) => onUnitChange?.(event.target.value)}
          >
            {units.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
      </div>
      {error ? (
        <p role="alert" className="mt-1 text-xs font-medium text-red-700 dark:text-red-300">
          {error}
        </p>
      ) : null}
    </div>
  );
}
