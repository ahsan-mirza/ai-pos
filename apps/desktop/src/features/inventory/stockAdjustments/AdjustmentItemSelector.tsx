import type { ProductRow } from "../api";
import { Field, control } from "../ui";

export function AdjustmentItemSelector({
  products,
  value,
  onChange,
  label = "Item",
  error,
}: {
  products: readonly ProductRow[];
  value: string;
  onChange: (productId: string, product: ProductRow | null) => void;
  label?: string;
  error?: string;
}) {
  return (
    <Field label={label} required error={error}>
      <select
        className={control}
        value={value}
        aria-label={label}
        onChange={(event) => {
          const id = event.target.value;
          onChange(id, products.find((item) => item.id === id) ?? null);
        }}
      >
        <option value="">Select {label.toLowerCase()}</option>
        {products.map((product) => (
          <option key={product.id} value={product.id}>
            {product.sku} · {product.name}
          </option>
        ))}
      </select>
    </Field>
  );
}
