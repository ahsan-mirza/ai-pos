import { Field, control } from "../ui";
import { yieldFieldLabel } from "./recipeMetrics";

export function RecipeYieldEditor({
  value,
  soldByWeight,
  onChange,
}: {
  value: string;
  soldByWeight: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <Field
      label={yieldFieldLabel(soldByWeight)}
      hint="Saving a recipe does not change stock. Consumption happens only when the dish is sold."
      required
    >
      <input
        className={control}
        inputMode="numeric"
        min={1}
        value={value}
        onChange={(event) => onChange(event.target.value.replace(/[^\d]/g, ""))}
        required
      />
    </Field>
  );
}
