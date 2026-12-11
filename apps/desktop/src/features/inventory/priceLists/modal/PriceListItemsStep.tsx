import { isMenuSkuHidden } from "@ai-pos/shared-types";
import { Trash2 } from "lucide-react";
import { useMemo } from "react";
import type { ProductRow } from "../../api";
import { control } from "../../ui";
import type { DraftListItem } from "../PriceListItemEditor";
import { PriceListPreview } from "../PriceListPreview";
import { PriceListProductSelector } from "../PriceListProductSelector";
import type { ProfilePriceListGuidance } from "./priceListProfile";

export function PriceListItemsStep({
  drafts,
  storeId,
  online,
  profile,
  guidance,
  currency,
  onChange,
}: {
  drafts: DraftListItem[];
  storeId: string | null;
  online: boolean;
  profile: string;
  guidance: ProfilePriceListGuidance | null;
  currency: string;
  onChange: (next: DraftListItem[]) => void;
}) {
  const existingIds = useMemo(() => new Set(drafts.map((row) => row.product_id)), [drafts]);
  const hideSku = isMenuSkuHidden(profile);
  const showMinQty = guidance?.showMinQty ?? !hideSku;

  function addProduct(product: ProductRow) {
    if (existingIds.has(product.id)) return;
    onChange([
      ...drafts,
      {
        product_id: product.id,
        sku: product.sku,
        name: product.name,
        retail: product.price_cents,
        mode: "price",
        value: (product.price_cents / 100).toFixed(2),
        min_qty: "1",
      },
    ]);
  }

  function patch(index: number, part: Partial<DraftListItem>) {
    onChange(drafts.map((row, at) => (at === index ? { ...row, ...part } : row)));
  }

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">Items & Pricing</h3>
        <p className="text-sm text-zinc-500">
          Assign catalogue products. Each line uses a fixed price or a percent discount (canonical rules).
        </p>
        {guidance?.portionsNote ? <p className="mt-1 text-xs text-zinc-500">{guidance.portionsNote}</p> : null}
      </div>
      <PriceListProductSelector storeId={storeId} online={online} existingIds={existingIds} onPick={addProduct} />
      <div className="overflow-x-auto">
        <table className="w-full min-w-[36rem] text-left text-sm">
          <thead className="text-xs uppercase tracking-wide text-zinc-500">
            <tr>
              <th className="pb-2 font-medium">Product</th>
              <th className="pb-2 pl-3 font-medium">Price as</th>
              <th className="pb-2 text-right font-medium">Value</th>
              {showMinQty ? <th className="pb-2 text-right font-medium">Min qty</th> : null}
              <th className="pb-2 font-medium">Preview</th>
              <th className="pb-2" />
            </tr>
          </thead>
          <tbody>
            {drafts.map((row, index) => {
              const priceCents = row.mode === "price" && row.value.trim() ? Math.round(Number(row.value) * 100) : null;
              const discountBps = row.mode === "discount" && row.value.trim() ? Math.round(Number(row.value) * 100) : null;
              return (
                <tr key={row.product_id} className="border-t border-zinc-200 dark:border-zinc-800">
                  <td className="py-2">
                    <span className="block font-medium">{row.name}</span>
                    {hideSku ? null : <span className="block font-mono text-xs text-zinc-500">{row.sku}</span>}
                  </td>
                  <td className="py-2 pl-3">
                    <select
                      className={`${control} min-h-11`}
                      value={row.mode}
                      onChange={(event) => patch(index, { mode: event.target.value as DraftListItem["mode"], value: "" })}
                    >
                      <option value="price">Fixed price</option>
                      <option value="discount">% off</option>
                    </select>
                  </td>
                  <td className="py-2 text-right">
                    <input
                      className={`${control} w-28 text-right`}
                      inputMode="decimal"
                      value={row.value}
                      onChange={(event) => patch(index, { value: event.target.value.replace(/[^\d.]/g, "") })}
                    />
                  </td>
                  {showMinQty ? (
                    <td className="py-2 text-right">
                      <input
                        className={`${control} w-20 text-right`}
                        inputMode="numeric"
                        value={row.min_qty}
                        onChange={(event) => patch(index, { min_qty: event.target.value.replace(/[^\d]/g, "") })}
                      />
                    </td>
                  ) : null}
                  <td className="py-2">
                    <PriceListPreview
                      name={row.name}
                      retailCents={row.retail}
                      priceCents={Number.isFinite(priceCents) ? priceCents : null}
                      discountBps={Number.isFinite(discountBps) ? discountBps : null}
                      currency={currency}
                    />
                  </td>
                  <td className="py-2 text-end">
                    <button
                      type="button"
                      className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-red-600 hover:bg-red-50"
                      aria-label={`Remove ${row.name}`}
                      onClick={() => onChange(drafts.filter((_, at) => at !== index))}
                    >
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {drafts.length === 0 ? <p className="py-6 text-sm text-zinc-500">No products on this list yet.</p> : null}
      </div>
    </div>
  );
}
