import { Field, control } from "../ui";
import { unitConversionLabel } from "./unitMetrics";

/**
 * Pack ↔ PIECE conversion.
 * Factor is integer pieces per pack and immutable after create (canonical UoM service).
 */
export function UnitConversionEditor({
  factor,
  onChange,
  locked,
  error,
}: {
  factor: string;
  onChange?: (value: string) => void;
  locked?: boolean;
  error?: string;
}) {
  if (locked) {
    const numeric = Number(factor);
    return (
      <Field label="Pieces per unit" hint="Piece count is fixed once the unit exists.">
        <p
          className="flex h-11 items-center rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-sm font-medium tabular-nums dark:border-zinc-700 dark:bg-zinc-900"
          data-unit-modal="factor-locked"
        >
          {Number.isFinite(numeric)
            ? unitConversionLabel({
                id: null,
                code: numeric === 1 ? "PIECE" : "CUSTOM",
                name: "",
                short_name: "",
                factor: numeric,
                is_system: false,
                is_active: true,
                products: 0,
              })
            : factor}
        </p>
      </Field>
    );
  }

  return (
    <Field
      label="Pieces per unit"
      required
      error={error}
      hint="Base unit is Piece. Factor must be a whole number ≥ 2."
    >
      <input
        className={control}
        inputMode="numeric"
        aria-label="Pieces per unit"
        value={factor}
        data-unit-modal="factor"
        onChange={(event) => onChange?.(event.target.value.replace(/\D/g, ""))}
        required
      />
    </Field>
  );
}
