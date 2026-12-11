import { formatMoney, isMenuSkuHidden } from "@ai-pos/shared-types";
import { Trash2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  inventoryApi,
  inventoryError,
  type PriceListDetail,
  type PriceListItemRow,
  type ProductRow,
} from "../api";
import { useResource } from "../resource";
import { Banner, Drawer, PrimaryButton, QuietButton, control } from "../ui";
import { PriceListPreview } from "./PriceListPreview";
import { PriceListProductSelector } from "./PriceListProductSelector";
import { effectiveListPriceCents } from "./priceListMetrics";

export interface DraftListItem {
  product_id: string;
  sku: string;
  name: string;
  retail: number;
  mode: "price" | "discount";
  value: string;
  min_qty: string;
}

function linesToDraft(lines: PriceListItemRow[]): DraftListItem[] {
  return lines.map((line) => ({
    product_id: line.product_id,
    sku: line.sku,
    name: line.name,
    retail: line.retail_price_cents,
    mode: line.price_cents !== null ? "price" : "discount",
    value:
      line.price_cents !== null
        ? (line.price_cents / 100).toFixed(2)
        : line.discount_bps != null
          ? String(line.discount_bps / 100)
          : "",
    min_qty: String(line.min_qty || 1),
  }));
}

export function PriceListItemEditor({
  listId,
  canManage,
  storeId,
  online,
  profile,
  onClose,
  onMessage,
  onChanged,
}: {
  listId: string;
  canManage: boolean;
  storeId: string | null;
  online: boolean;
  profile: string;
  onClose: () => void;
  onMessage: (text: string) => void;
  onChanged: () => void;
}) {
  const load = useCallback(() => inventoryApi.priceList(listId), [listId]);
  const { data, error, loading, reload } = useResource(load, online);
  const [draft, setDraft] = useState<DraftListItem[]>([]);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const hideSku = isMenuSkuHidden(profile);
  const showMinQty = !hideSku;

  useEffect(() => {
    if (!data) return;
    setDraft(linesToDraft(data.lines));
    setDirty(false);
  }, [data]);

  const existingIds = useMemo(() => new Set(draft.map((row) => row.product_id)), [draft]);
  const currency = data?.currency || "AED";
  const list = data as PriceListDetail | null;

  function change(index: number, patch: Partial<DraftListItem>) {
    setDraft((current) => current.map((row, at) => (at === index ? { ...row, ...patch } : row)));
    setDirty(true);
  }

  function addProduct(product: ProductRow) {
    if (existingIds.has(product.id)) return;
    setDraft((current) => [
      ...current,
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
    setDirty(true);
  }

  async function save() {
    if (!canManage || !online) return;
    const items = [];
    for (const row of draft) {
      const value = Number(row.value);
      if (!row.value.trim() || !Number.isFinite(value) || value < 0) {
        setFormError(`${row.name}: enter a price or a discount.`);
        return;
      }
      items.push({
        product_id: row.product_id,
        price_cents: row.mode === "price" ? Math.round(value * 100) : null,
        discount_bps: row.mode === "discount" ? Math.round(value * 100) : null,
        min_qty: Math.max(1, Number(row.min_qty) || 1),
        volume_breaks: [],
      });
    }
    setBusy(true);
    setFormError(null);
    try {
      const saved = await inventoryApi.putPriceListItems(listId, items);
      setDraft(linesToDraft(saved.lines));
      setDirty(false);
      onMessage(`${items.length} price${items.length === 1 ? "" : "s"} saved.`);
      onChanged();
      reload();
    } catch (caught) {
      setFormError(inventoryError(caught, "Could not save list items."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Drawer
      title={list?.name ?? "Price list"}
      wide
      onClose={onClose}
      footer={
        canManage ? (
          <div className="flex justify-end gap-2">
            <QuietButton onClick={onClose}>Close</QuietButton>
            <PrimaryButton disabled={busy || !online || !dirty} onClick={() => void save()}>
              {busy ? "Saving…" : "Save prices"}
            </PrimaryButton>
          </div>
        ) : undefined
      }
    >
      <div className="space-y-4">
        {loading ? <p className="text-sm text-zinc-500">Loading items…</p> : null}
        {error ? <Banner tone="error">{error}</Banner> : null}
        {formError ? <Banner tone="error">{formError}</Banner> : null}
        {list ? (
          <p className="text-sm text-zinc-500">
            {list.scope_name ? `${list.scope_name} · ` : ""}
            {list.scope} · {list.currency ?? currency}
            {hideSku ? " · Portion prices stay on the menu item; this list prices the product." : null}
          </p>
        ) : null}
        {canManage ? (
          <PriceListProductSelector storeId={storeId} online={online} existingIds={existingIds} onPick={addProduct} />
        ) : null}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-zinc-500">
              <tr>
                <th className="pb-2 font-medium">Product</th>
                <th className="pb-2 text-right font-medium">Retail</th>
                <th className="pb-2 pl-4 font-medium">Price as</th>
                <th className="pb-2 text-right font-medium">Value</th>
                {showMinQty ? <th className="pb-2 text-right font-medium">From qty</th> : null}
                <th className="pb-2 font-medium">Preview</th>
                <th className="pb-2" />
              </tr>
            </thead>
            <tbody>
              {draft.map((row, index) => {
                const priceCents = row.mode === "price" && row.value.trim() ? Math.round(Number(row.value) * 100) : null;
                const discountBps = row.mode === "discount" && row.value.trim() ? Math.round(Number(row.value) * 100) : null;
                return (
                  <tr key={row.product_id} className="border-t border-zinc-200 dark:border-zinc-800">
                    <td className="py-2.5">
                      <span className="block font-medium">{row.name}</span>
                      {hideSku ? null : <span className="block font-mono text-xs text-zinc-500">{row.sku}</span>}
                    </td>
                    <td className="py-2.5 text-right tabular-nums text-zinc-500">{formatMoney(row.retail, currency)}</td>
                    <td className="py-2.5 pl-4">
                      <select
                        className={`${control} min-h-11`}
                        aria-label={`How ${row.name} is priced`}
                        disabled={!canManage}
                        value={row.mode}
                        onChange={(event) => change(index, { mode: event.target.value as DraftListItem["mode"], value: "" })}
                      >
                        <option value="price">Fixed price</option>
                        <option value="discount">% off</option>
                      </select>
                    </td>
                    <td className="py-2.5 text-right">
                      <input
                        aria-label={`${row.name} ${row.mode === "price" ? "price" : "discount"}`}
                        disabled={!canManage}
                        inputMode="decimal"
                        value={row.value}
                        onChange={(event) => change(index, { value: event.target.value.replace(/[^\d.]/g, "") })}
                        className={`${control} w-28 text-right`}
                      />
                    </td>
                    {showMinQty ? (
                      <td className="py-2.5 text-right">
                        <input
                          aria-label={`${row.name} minimum quantity`}
                          disabled={!canManage}
                          inputMode="numeric"
                          value={row.min_qty}
                          onChange={(event) => change(index, { min_qty: event.target.value.replace(/[^\d]/g, "") })}
                          className={`${control} w-20 text-right`}
                        />
                      </td>
                    ) : null}
                    <td className="py-2.5">
                      <PriceListPreview
                        name={row.name}
                        retailCents={row.retail}
                        priceCents={Number.isFinite(priceCents) ? priceCents : null}
                        discountBps={Number.isFinite(discountBps) ? discountBps : null}
                        currency={currency}
                      />
                      <span className="sr-only">
                        {effectiveListPriceCents(row.retail, priceCents, discountBps) ?? ""}
                      </span>
                    </td>
                    <td className="py-2.5 pl-2 text-right">
                      {canManage ? (
                        <button
                          type="button"
                          aria-label={`Remove ${row.name}`}
                          className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-red-600 hover:bg-red-50"
                          onClick={() => {
                            setDraft((current) => current.filter((_, at) => at !== index));
                            setDirty(true);
                          }}
                        >
                          <Trash2 size={16} aria-hidden="true" />
                        </button>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {list && draft.length === 0 ? <p className="py-8 text-sm text-zinc-500">No products on this list yet.</p> : null}
        </div>
      </div>
    </Drawer>
  );
}
