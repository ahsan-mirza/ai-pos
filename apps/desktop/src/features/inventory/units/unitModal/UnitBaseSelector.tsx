import { Box } from "lucide-react";
import { Field, control } from "../../ui";

/** Base unit is always PIECE for pack conversions. */
export function UnitBaseSelector() {
  return (
    <Field label="Base unit" required>
      <div className="relative" data-unit-modal="base">
        <span className="pointer-events-none absolute inset-y-0 start-3 flex items-center text-zinc-400">
          <Box className="h-4 w-4" aria-hidden="true" />
        </span>
        <select className={`${control} cursor-not-allowed appearance-none ps-10`} value="PIECE" disabled aria-label="Base unit">
          <option value="PIECE">Piece</option>
        </select>
      </div>
    </Field>
  );
}
