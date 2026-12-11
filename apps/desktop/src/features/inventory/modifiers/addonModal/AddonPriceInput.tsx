import { Info } from "lucide-react";
import { control } from "../../ui";

export function AddonPriceInput({
  value,
  currency,
  error,
  onChange,
  id,
}: {
  value: string;
  currency: string;
  error?: string;
  onChange: (value: string) => void;
  id?: string;
}) {
  return (
    <div className="min-w-0">
      <label className="mb-1 flex h-4 items-center gap-1 text-xs font-medium leading-none text-zinc-500">
        <span className="truncate">Price change ({currency})</span>
        <span
          className="inline-flex shrink-0"
          title="Add-on to the item price. Portions stay separate from add-ons."
        >
          <Info className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      </label>
      <input
        id={id}
        className={control}
        inputMode="decimal"
        aria-label={`Price change (${currency})`}
        aria-invalid={Boolean(error)}
        value={value}
        placeholder="0.00"
        onChange={(event) => onChange(event.target.value)}
      />
      {error ? <p className="mt-1 text-xs font-medium text-red-700 dark:text-red-300">{error}</p> : null}
    </div>
  );
}
