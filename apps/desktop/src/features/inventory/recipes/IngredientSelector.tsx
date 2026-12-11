import { Field, control } from "../ui";
import type { ProductRow } from "../api";

export function IngredientSelector({
  value,
  ingredients,
  excludeIds,
  onChange,
  hideLabel,
}: {
  value: string;
  ingredients: readonly ProductRow[];
  excludeIds?: ReadonlySet<string>;
  onChange: (ingredientId: string) => void;
  hideLabel?: boolean;
}) {
  const options = ingredients.filter((item) => item.id === value || !excludeIds?.has(item.id));

  return (
    <Field label={hideLabel ? "" : "Ingredient"} required={!hideLabel}>
      <select className={control} aria-label="Ingredient" value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">Choose an ingredient</option>
        {options.map((item) => (
          <option key={item.id} value={item.id}>
            {item.sku ? `${item.sku} · ${item.name}` : item.name}
          </option>
        ))}
      </select>
    </Field>
  );
}
