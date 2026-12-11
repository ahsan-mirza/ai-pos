import { useCallback } from "react";
import { inventoryApi, type ProductRow } from "../api";
import { useResource } from "../resource";
import { control } from "../ui";

function availableQty(product: ProductRow): number | null {
  if (typeof product.stock_quantity !== "number") return null;
  const reserved = typeof (product as { quantity_reserved?: number }).quantity_reserved === "number"
    ? (product as { quantity_reserved?: number }).quantity_reserved ?? 0
    : 0;
  return product.stock_quantity - reserved;
}

export function TransferItemSelector({
  storeId,
  online,
  value,
  onChange,
  label = "Product",
  excludeIds = [],
}: {
  storeId: string | null;
  online: boolean;
  value: string;
  onChange: (productId: string) => void;
  label?: string;
  excludeIds?: readonly string[];
}) {
  const load = useCallback(
    () => (storeId ? inventoryApi.products({ limit: 100, store_id: storeId }) : Promise.resolve([])),
    [storeId],
  );
  const { data } = useResource(load, online && Boolean(storeId));
  const products = (data ?? []).filter((product) => !excludeIds.includes(product.id) || product.id === value);

  return (
    <select
      className={control}
      aria-label={label}
      value={value}
      disabled={!storeId}
      required
      data-transfers="item"
      onChange={(event) => onChange(event.target.value)}
    >
      <option value="">{storeId ? label : "Choose source location first"}</option>
      {products.map((product) => {
        const available = availableQty(product);
        return (
          <option key={product.id} value={product.id}>
            {product.sku} · {product.name}
            {available === null ? "" : ` · ${available} available`}
          </option>
        );
      })}
    </select>
  );
}

export { availableQty as transferAvailableQty };
