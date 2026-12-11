import { useCallback } from "react";
import { inventoryApi, type ProductRow } from "../api";
import { useResource } from "../resource";
import { control } from "../ui";

export function PurchaseOrderItemSelector({
  storeId,
  online,
  value,
  onChange,
  label = "Product",
}: {
  storeId: string | null;
  online: boolean;
  value: string;
  onChange: (productId: string) => void;
  label?: string;
}) {
  const load = useCallback(() => inventoryApi.products({ limit: 100, store_id: storeId }), [storeId]);
  const { data } = useResource(load, online);
  const products: ProductRow[] = data ?? [];

  return (
    <select className={control} aria-label={label} value={value} onChange={(event) => onChange(event.target.value)} required>
      <option value="">{label}</option>
      {products.map((product) => (
        <option key={product.id} value={product.id}>
          {product.sku} · {product.name}
        </option>
      ))}
    </select>
  );
}
