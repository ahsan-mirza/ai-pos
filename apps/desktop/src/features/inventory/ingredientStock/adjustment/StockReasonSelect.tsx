import { ClipboardList } from "lucide-react";
import { adjustmentReasonLabels, type AdjustmentReason } from "@ai-pos/shared-types";
import { control } from "../../ui";

export function StockReasonSelect({
  value,
  options,
  onChange,
  error,
}: {
  value: AdjustmentReason | "";
  options: readonly AdjustmentReason[];
  onChange: (value: AdjustmentReason) => void;
  error?: string;
}) {
  return (
    <div className="min-w-0">
      <label className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-200">
        Reason <span className="text-primary">*</span>
      </label>
      <div className="relative">
        <ClipboardList className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" aria-hidden="true" />
        <select
          className={`${control} ps-9 ${error ? "border-red-400" : ""}`}
          aria-invalid={error ? true : undefined}
          value={value}
          onChange={(event) => onChange(event.target.value as AdjustmentReason)}
        >
          <option value="">Choose a reason…</option>
          {options.map((code) => (
            <option key={code} value={code}>
              {adjustmentReasonLabels[code]}
            </option>
          ))}
        </select>
      </div>
      {error ? (
        <p role="alert" className="mt-1 text-xs font-medium text-red-700 dark:text-red-300">
          {error}
        </p>
      ) : null}
    </div>
  );
}
