import { UnitConversionEditor } from "../UnitConversionEditor";
import { UnitBaseSelector } from "./UnitBaseSelector";
import { UnitConversionPreview } from "./UnitConversionPreview";
import { UnitMeasurementSelector } from "./UnitMeasurementSelector";

export function UnitMeasurementSection({
  factor,
  locked,
  factorError,
  symbol,
  name,
  onFactorChange,
}: {
  factor: string;
  locked: boolean;
  factorError?: string;
  symbol: string;
  name: string;
  onFactorChange: (value: string) => void;
}) {
  return (
    <section
      className="space-y-4 rounded-2xl border border-zinc-200 bg-zinc-50/80 p-4 dark:border-zinc-700 dark:bg-zinc-900/50"
      data-unit-modal="measurement-section"
    >
      <h3 className="text-sm font-semibold text-zinc-800 dark:text-zinc-100">Measurement &amp; Conversion</h3>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <UnitMeasurementSelector />
        <UnitBaseSelector />
      </div>
      <UnitConversionEditor
        factor={factor}
        locked={locked}
        error={factorError}
        onChange={onFactorChange}
      />
      <UnitConversionPreview symbol={symbol} name={name} factor={factor} />
    </section>
  );
}
