import { Field, control } from "../ui";

/** Option price adjustment in major currency units (canonical cents on save). */
export function ModifierPricingEditor({
  value,
  onChange,
  label = "Price change",
  hideLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  hideLabel?: boolean;
}) {
  return (
    <Field label={hideLabel ? "" : label} hint={hideLabel ? undefined : "Add-on to the item price. Portions stay separate."}>
      <input
        className={control}
        inputMode="decimal"
        aria-label={label}
        value={value}
        placeholder="0.00"
        onChange={(event) => onChange(event.target.value)}
      />
    </Field>
  );
}
