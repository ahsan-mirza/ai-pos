import type { AdjustmentReason } from "@ai-pos/shared-types";
import { WASTE_REASON_CODES, wasteReasonLabel } from "./voidWasteApi";

export function WasteReasonSelector({
  value,
  onChange,
}: {
  value: AdjustmentReason;
  onChange: (value: AdjustmentReason) => void;
}) {
  return (
    <label className="block text-sm font-medium text-zinc-800 dark:text-zinc-100">
      Reason
      <select
        className="mt-1.5 h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/30 dark:border-zinc-700 dark:bg-zinc-900"
        value={value}
        onChange={(event) => onChange(event.target.value as AdjustmentReason)}
      >
        {WASTE_REASON_CODES.map((code) => (
          <option key={code} value={code}>
            {wasteReasonLabel(code)}
          </option>
        ))}
      </select>
    </label>
  );
}
