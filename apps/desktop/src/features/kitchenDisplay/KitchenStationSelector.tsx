import type { KitchenStation } from "@ai-pos/shared-types";
import { ChevronDown } from "lucide-react";

export function KitchenStationSelector({
  stations,
  value,
  onChange,
  disabled,
}: {
  stations: KitchenStation[];
  value: string | null;
  onChange: (stationId: string) => void;
  disabled?: boolean;
}) {
  if (stations.length === 0) return null;
  return (
    <label className="relative inline-flex min-w-[10rem] items-center" data-kds="station-selector">
      <span className="sr-only">Kitchen station</span>
      <select
        value={value ?? ""}
        disabled={disabled || stations.length === 0}
        onChange={(event) => onChange(event.target.value)}
        className="h-11 appearance-none rounded-xl border border-zinc-200 bg-white pe-9 ps-3 text-sm font-semibold text-zinc-800 outline-none ring-orange-500/30 focus:ring-2 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
      >
        {stations.map((station) => (
          <option key={station.id} value={station.id}>
            {station.name}
            {station.is_default ? " (default)" : ""}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute end-3 h-4 w-4 text-zinc-400" aria-hidden="true" />
    </label>
  );
}
