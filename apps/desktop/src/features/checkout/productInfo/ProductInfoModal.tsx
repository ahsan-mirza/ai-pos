import {
  formatMoney,
  formatWeight,
  Permission,
  type Availability,
  type ComboSlot,
  type ModifierGroup,
  type ProductUpsert,
} from "@ai-pos/shared-types";
import { useEffect, useState } from "react";
import { branchAvailability, productCost, productRecipe } from "../../../lib/api";
import { useCapabilities } from "../../../lib/capabilities";
import { stockTone, stockUnit } from "../catalogCard";
import { buildProductInfoFields, productIsTracked } from "./productInfoFields";
import { isMenuProfile } from "./productInfoLabels";
import { ProductInfoFooter } from "./ProductInfoFooter";
import { ProductInfoGrid } from "./ProductInfoGrid";
import { ProductInfoHeader } from "./ProductInfoHeader";
import { ProductInventorySummary } from "./ProductInventorySummary";
import { ProductStatusBadges } from "./ProductStatusBadges";

export type ProductInfoModalProps = {
  product: ProductUpsert;
  /** Other sellable variants of the same model. Each row uses that variant's own stock. */
  variants: ProductUpsert[];
  title?: string;
  /** A style with several sizes or colours. Stock is shown on each variant, not as one total. */
  perVariant?: boolean;
  currency: string;
  online: boolean;
  storeId: string;
  permissions: readonly string[];
  groups: ModifierGroup[];
  combos: ComboSlot[];
  onClose: () => void;
};

/**
 * Read-only product information dialog for the register catalogue.
 * Does not modify the order, stock, or product configuration.
 */
export function ProductInfoModal({
  product,
  variants,
  title,
  perVariant = false,
  currency,
  online,
  storeId,
  permissions,
  groups,
  combos,
  onClose,
}: ProductInfoModalProps) {
  const { profile } = useCapabilities();
  const menu = isMenuProfile(profile);
  const [live, setLive] = useState<Availability | null>(null);
  const [stale, setStale] = useState(!online);
  const [costCents, setCostCents] = useState<number | null>(null);
  const [recipe, setRecipe] = useState<{ notes: string | null; lines: { name: string; quantity: number; weighed: boolean }[] } | null>(
    null,
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    let cancelled = false;
    setLive(null);
    setCostCents(null);
    setRecipe(null);
    setStale(!online);
    if (!online) return;
    void branchAvailability({ productId: product.id })
      .then((result) => {
        if (!cancelled) setLive(result);
      })
      .catch(() => {
        if (!cancelled) setStale(true);
      });
    if (permissions.includes(Permission.InventoryAdjustStock)) {
      void productCost(product.id, storeId).then((row) => {
        if (cancelled || row === null) return;
        const cents = row.weighted_average_cost_cents ?? row.last_purchase_cost_cents ?? row.default_cost_cents;
        if (cents != null) setCostCents(cents);
      });
    }
    if (permissions.includes(Permission.PortalInventoryManage) && product.has_recipe) {
      void productRecipe(product.id).then((row) => {
        if (cancelled || row === null) return;
        setRecipe({
          notes: row.notes,
          lines: row.lines.map((line) => ({ name: line.ingredient_name, quantity: line.quantity, weighed: line.sold_by_weight })),
        });
      });
    }
    return () => {
      cancelled = true;
    };
  }, [online, permissions, product, storeId]);

  const here = live?.branches.find((branch) => branch.store_id === storeId) ?? null;
  const available = here?.quantity_available ?? product.stock_quantity;
  const tone = stockTone({
    tracked: productIsTracked(product),
    available,
    onHand: here?.quantity_on_hand,
    reorder: here?.min_reorder_level,
  });
  const specs = Object.entries(product.specifications ?? {}).filter(([, value]) => value.trim() !== "");
  const siblings = variants.filter((item) => item.id !== product.id);
  const heading = title ?? product.name;
  const fields = buildProductInfoFields({
    product,
    variants,
    currency,
    profile,
    perVariant,
    costCents: menu ? null : costCents,
  });

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-details-title"
        className="modal-card max-w-xl p-5 sm:p-6"
        data-product-info-modal="redesign"
      >
        <div className="space-y-4">
          <ProductInfoHeader
            imageSrc={product.thumb_url ?? product.image_url}
            category={product.category}
            title={heading}
            subtitle={perVariant ? `${variants.length} sizes and colours` : product.sku?.trim() || null}
            menu={menu}
            onClose={onClose}
            badges={
              <ProductStatusBadges
                active={product.is_active !== false}
                tone={tone}
                showTone={!perVariant}
                stale={stale && !perVariant}
              />
            }
          />

          <ProductInfoGrid fields={fields} />

          <ProductInventorySummary product={product} perVariant={perVariant} available={available} here={here} live={live} />

          {siblings.length > 0 || perVariant ? (
            <section>
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Variants</h3>
              <ul className="mt-2 divide-y divide-zinc-200 text-sm dark:divide-zinc-800">
                {variants.map((item) => (
                  <li key={item.id} className="flex items-baseline justify-between gap-3 py-1.5">
                    <span className="min-w-0">
                      <span className="block truncate font-medium">
                        {Object.values(item.variant_attributes ?? {}).join(" · ") || item.name}
                      </span>
                      <span className="block truncate font-mono text-[0.6875rem] text-zinc-500">{item.sku}</span>
                    </span>
                    <span className="shrink-0 text-right tabular-nums">
                      <span className="block">{formatMoney(item.price_cents, currency)}</span>
                      <span className="block text-[0.6875rem] text-zinc-500">
                        {productIsTracked(item)
                          ? item.sold_by_weight
                            ? formatWeight(item.stock_quantity)
                            : variantStockLabel(item)
                          : "Not tracked"}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {groups.length > 0 ? (
            <section>
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Modifiers</h3>
              <ul className="mt-2 space-y-2 text-sm">
                {groups.map((group) => (
                  <li key={group.id}>
                    <p className="font-medium">{group.name}</p>
                    <p className="text-zinc-500 dark:text-zinc-400">
                      {group.options
                        .filter((option) => option.is_active)
                        .map((option) => option.name)
                        .join(", ")}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {combos.length > 0 ? (
            <section>
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Meal choices</h3>
              <ul className="mt-2 space-y-2 text-sm">
                {combos.map((slot) => (
                  <li key={slot.id}>
                    <p className="font-medium">{slot.name}</p>
                    <p className="text-zinc-500 dark:text-zinc-400">{slot.options.map((option) => option.name).join(", ")}</p>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {specs.length > 0 ? (
            <section>
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Details</h3>
              <dl className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {specs.map(([key, value]) => (
                  <div key={key} className="min-w-0 rounded-xl border border-zinc-200 px-3 py-2 dark:border-zinc-700">
                    <dt className="text-[0.6875rem] font-medium text-zinc-500">{key.replaceAll("_", " ")}</dt>
                    <dd className="truncate text-sm font-semibold" title={value}>
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ) : null}

          {recipe ? (
            <section>
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Recipe</h3>
              {recipe.notes ? <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">{recipe.notes}</p> : null}
              <ul className="mt-2 text-sm">
                {recipe.lines.map((line) => (
                  <li key={line.name} className="flex justify-between gap-3 py-0.5">
                    <span>{line.name}</span>
                    <span className="tabular-nums text-zinc-500">{line.weighed ? formatWeight(line.quantity) : line.quantity}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <ProductInfoFooter />
        </div>
      </div>
    </div>
  );
}

function variantStockLabel(product: ProductUpsert): string {
  const unit = stockUnit(product);
  return unit ? `${product.stock_quantity} ${unit}` : String(product.stock_quantity);
}
