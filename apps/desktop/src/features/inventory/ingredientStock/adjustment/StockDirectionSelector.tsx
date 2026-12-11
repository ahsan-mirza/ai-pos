import { Minus, Plus } from "lucide-react";
import type { AdjustmentMode } from "@ai-pos/shared-types";

type Direction = Extract<AdjustmentMode, "add" | "remove">;

export function StockDirectionSelector({
  value,
  onChange,
  error,
}: {
  value: Direction;
  onChange: (value: Direction) => void;
  error?: string;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1 text-sm font-medium text-zinc-700 dark:text-zinc-200">
        Direction <span className="text-primary">*</span>
      </legend>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          aria-pressed={value === "add"}
          onClick={() => onChange("add")}
          className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-semibold transition ${
            value === "add"
              ? "border-primary bg-primary/10 text-primary"
              : "border-zinc-300 bg-white text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
          }`}
        >
          <Plus className="h-4 w-4 text-emerald-600" aria-hidden="true" />
          Add to stock
        </button>
        <button
          type="button"
          aria-pressed={value === "remove"}
          onClick={() => onChange("remove")}
          className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-semibold transition ${
            value === "remove"
              ? "border-primary bg-primary/10 text-primary"
              : "border-zinc-300 bg-white text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
          }`}
        >
          <Minus className="h-4 w-4 text-red-600" aria-hidden="true" />
          Remove from stock
        </button>
      </div>
      {error ? (
        <p role="alert" className="mt-1 text-xs font-medium text-red-700 dark:text-red-300">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
