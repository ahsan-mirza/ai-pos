import { Field, control } from "../ui";
import { quantityUnitLabel } from "./recipeMetrics";

export function RecipeQuantityControl({
  value,
  soldByWeight,
  onChange,
  hideLabel,
}: {
  value: string;
  soldByWeight: boolean;
  onChange: (value: string) => void;
  hideLabel?: boolean;
}) {
  const unit = quantityUnitLabel(soldByWeight);
  return (
    <Field label={hideLabel ? "" : "Quantity"} hint={hideLabel ? undefined : unit}>
      <input
        className={control}
        inputMode="numeric"
        aria-label={`Quantity (${unit})`}
        value={value}
        placeholder={unit}
        onChange={(event) => onChange(event.target.value.replace(/[^\d]/g, ""))}
      />
    </Field>
  );
}
