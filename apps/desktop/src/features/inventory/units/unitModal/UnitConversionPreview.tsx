import { ArrowLeftRight } from "lucide-react";
import { unitConversionPreview } from "../unitMetrics";

export function UnitConversionPreview({
  symbol,
  name,
  factor,
}: {
  symbol: string;
  name: string;
  factor: string;
}) {
  const preview = unitConversionPreview(symbol, name, factor);
  if (!preview) return null;

  return (
    <div
      className="flex min-h-11 items-center gap-3 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-sm text-sky-900 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-100"
      role="status"
      data-unit-modal="conversion-preview"
    >
      <ArrowLeftRight className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="font-semibold">{preview}</span>
    </div>
  );
}
