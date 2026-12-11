import { Scale } from "lucide-react";
import { Field, control } from "../../ui";

/**
 * Canonical pack UoM is always Piece / Count.
 * Weight/volume are handled via product sold_by_weight, not this Units API.
 */
export function UnitMeasurementSelector() {
  return (
    <Field label="Measurement type" required>
      <div className="relative" data-unit-modal="measurement">
        <span className="pointer-events-none absolute inset-y-0 start-3 flex items-center text-zinc-400">
          <Scale className="h-4 w-4" aria-hidden="true" />
        </span>
        <select className={`${control} cursor-not-allowed appearance-none ps-10`} value="piece" disabled aria-label="Measurement type">
          <option value="piece">Piece / Count</option>
        </select>
      </div>
    </Field>
  );
}
