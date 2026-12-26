import type { StockRow } from "@ai-pos/shared-types";
import { useCallback } from "react";
import { inventoryApi } from "../api";
import { useResource } from "../resource";
import { Banner, Drawer } from "../ui";

export function MovementHistoryDrawer({ row, onClose }: { row: StockRow; onClose: () => void }) {
  const load = useCallback(
    () => inventoryApi.movements({ product_id: row.product_id, store_id: row.store_id, limit: 20 }),
    [row.product_id, row.store_id],
  );
  const { data, error } = useResource(load);
  return (
    <Drawer title={`${row.name} movements`} onClose={onClose}>
      {error ? <Banner tone="error">{error}</Banner> : null}
      <ul className="space-y-2 text-sm">
        {(Array.isArray(data) ? data : []).map((movement) => (
          <li key={movement.id} className="rounded-xl bg-zinc-50 p-2 dark:bg-zinc-900">
            <p className="font-semibold">
              {movement.movement_type} · {movement.quantity}
            </p>
            <p className="text-zinc-500">
              {movement.user_name ?? "System"} · {movement.created_at}
            </p>
            <p>{movement.note}</p>
          </li>
        ))}
      </ul>
    </Drawer>
  );
}
