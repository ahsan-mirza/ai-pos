import { isMenuSkuHidden, profileSpec } from "@ai-pos/shared-types";
import {
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  ChefHat,
  Layers,
  Package,
  PauseCircle,
  Tag,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useDebouncedSearch } from "../../components/shell/posControls";
import { useConfirm } from "../../components/ConfirmDialog";
import { useShell } from "../../components/shell/ShellContext";
import { requestCatalogueSync } from "../checkout/catalog";
import { cachedProducts, inTauri } from "../../lib/tauri";
import { activeStore, useBusinessCurrency } from "../checkout/currency";
import {
  inventoryApi,
  inventoryError,
  isOffline,
  type BatchDetail,
  type CountDetail,
  type PriceChangeRow,
  type PricingDisplayRow,
  type ProductRow,
  type StoreRow,
} from "./api";
import { localMenuRows } from "./localCatalog";
import {
  EMPTY_MENU_ITEM_FILTERS,
  filterMenuItems,
  MenuItemFormModal,
  MenuItemMetricCard,
  MenuItemMetricGrid,
  MenuItemsPageHeader,
  MenuItemTable,
  MenuItemToolbar,
  menuItemMetrics,
  menuItemTableFilters,
  type AvailabilitySaveState,
  type MenuItemFilters,
} from "./menuItems";
import {
  BulkPriceUpdateModal,
  EMPTY_PRICING_FILTERS,
  filterPricingRows,
  PriceEditorModal,
  PricingMetricCard,
  PricingMetricGrid,
  PricingPageHeader,
  PricingTable,
  PricingToolbar,
  pricingMetrics,
  pricingTableFilters,
  type PricingFilters,
} from "./pricing";
import { useResource } from "./resource";
import { Banner, Drawer, Field, FilterSearch, PrimaryButton, QuietButton, Table, control } from "./ui";
import { INVENTORY_TAB_HANDOFF } from "./tabs";

export { StockPanel } from "./ingredientStock";

export interface WorkspaceAccess {
  online: boolean;
  storeId: string | null;
  manage: boolean;
  /** Catalog writes are tenant-wide. A store-bound sign-in can search and select, and the API refuses the write. */
  catalogAdmin: boolean;
  pharmacy: boolean;
  pharmacyCatalogue: boolean;
  canAdjust: boolean;
  canPrice: boolean;
  weighed: boolean;
  serialized: boolean;
  fashion: boolean;
  fnb: boolean;
  recipes: boolean;
  /** Modifier groups on menu items (restaurant / cafe / QSR). */
  menuModifiers: boolean;
  profile: string;
}

export { PriceListsPanel } from "./priceListsPanel";
export { PriceChangesPanel } from "./priceChangesPanel";
export { RecipesPanel } from "./recipes";
export { StockAdjustmentsPanel } from "./stockAdjustments";
export { PurchaseOrdersPanel } from "./purchaseOrders";
export { TransfersPanel } from "./transfers";
export { ReplenishmentPanel } from "./replenishment";

function ProductSelect({
  storeId,
  online,
  value,
  onChange,
}: {
  storeId: string | null;
  online: boolean;
  value: string;
  onChange: (id: string) => void;
}) {
  const load = useCallback(() => inventoryApi.products({ limit: 100, store_id: storeId }), [storeId]);
  const { data } = useResource(load, online);
  return (
    <select className={control} aria-label="Product" value={value} onChange={(event) => onChange(event.target.value)} required>
      <option value="">Product</option>
      {(Array.isArray(data) ? data : []).map((product) => (
        <option key={product.id} value={product.id}>{product.sku} · {product.name}</option>
      ))}
    </select>
  );
}

export function ProductsPanel(access: WorkspaceAccess) {
  const confirm = useConfirm();
  const { navigate } = useShell();
  const currency = useBusinessCurrency();
  const store = activeStore();
  const menuTitle = access.fnb ? "Menu Items" : "Products";
  const skuHidden = isMenuSkuHidden(access.profile);
  const [q, setQ] = useState("");
  const { debounced, flush } = useDebouncedSearch(q);
  const [filters, setFilters] = useState<MenuItemFilters>(EMPTY_MENU_ITEM_FILTERS);
  const [editing, setEditing] = useState<ProductRow | "new" | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [availabilityState, setAvailabilityState] = useState<Record<string, AvailabilitySaveState>>({});
  const [branchId, setBranchId] = useState(access.storeId ?? store.id);
  const [stores, setStores] = useState<StoreRow[]>([]);

  useEffect(() => {
    if (!access.online || !access.catalogAdmin) return;
    void inventoryApi.stores().then(setStores).catch(() => setStores([]));
  }, [access.catalogAdmin, access.online]);

  const loadStoreId = access.catalogAdmin ? branchId || access.storeId : access.storeId;
  const load = useCallback(async () => {
    try {
      if (inTauri() && !access.pharmacy) {
        const local = localMenuRows(await cachedProducts(), debounced);
        if (local.length > 0) return local;
      }
      if (access.pharmacy) return await inventoryApi.pharmacyProducts(debounced);
      if (debounced.trim()) {
        const hits = await inventoryApi.searchProducts(debounced.trim(), loadStoreId);
        return hits.map((hit) => hit.product);
      }
      return await inventoryApi.products({ limit: 500, store_id: loadStoreId });
    } catch (caught) {
      if (!inTauri() || !isOffline(caught)) throw caught;
      return localMenuRows(await cachedProducts(), debounced);
    }
  }, [access.pharmacy, debounced, loadStoreId]);
  const { data, error, loading, reload } = useResource(load, true);

  const rows = Array.isArray(data) ? data : [];
  const metrics = useMemo(() => menuItemMetrics(rows), [rows]);
  const categories = useMemo(
    () =>
      [...new Set(rows.map((row) => row.category?.trim()).filter((name): name is string => Boolean(name)))].sort((a, b) =>
        a.localeCompare(b),
      ),
    [rows],
  );
  const visible = useMemo(() => filterMenuItems(rows, filters), [filters, rows]);
  const tableFilters = useMemo(
    () =>
      menuItemTableFilters(filters, categories, { showRecipe: access.recipes && access.fnb, showPortions: access.fnb }, setFilters),
    [access.fnb, access.recipes, categories, filters],
  );

  const branchLabel = `${store.name || "Branch"} · ${profileSpec(access.profile).shortLabel}`;

  async function setActive(product: ProductRow, nextActive?: boolean) {
    if (!access.online || busy) return;
    const active = nextActive ?? product.is_active === false;
    if ((product.is_active !== false) === active) return;
    setBusy(true);
    setActionError(null);
    setAvailabilityState((current) => ({ ...current, [product.id]: "saving" }));
    try {
      await inventoryApi.updateProduct(product.id, { is_active: active });
      setMessage(active ? `${product.name} is active and can be sold.` : `${product.name} is inactive and hidden on the register.`);
      setAvailabilityState((current) => ({ ...current, [product.id]: "idle" }));
      requestCatalogueSync();
      reload();
    } catch (caught) {
      setAvailabilityState((current) => ({ ...current, [product.id]: "error" }));
      setActionError(inventoryError(caught, "Could not update this product."));
    } finally {
      setBusy(false);
    }
  }

  async function removeProduct(product: ProductRow) {
    if (!access.online || busy) return;
    const ok = await confirm({
      title: `Delete ${product.name}?`,
      message: `${skuHidden ? product.name : product.sku} will be removed. Products with sales or stock stay in the catalog. Deactivate those so the register stops selling them. This cannot be undone.`,
      confirmLabel: access.fnb ? "Delete menu item" : "Delete product",
      tone: "danger",
    });
    if (!ok) return;
    setBusy(true);
    setActionError(null);
    try {
      await inventoryApi.deleteProduct(product.id);
      setMessage(`${product.name} was deleted.`);
      requestCatalogueSync();
      reload();
    } catch (caught) {
      setActionError(inventoryError(caught, "Could not delete this product."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-[var(--pos-space-4)]">
      <MenuItemsPageHeader
        title={menuTitle}
        subtitle={
          access.fnb
            ? "Manage menu products, prices, recipes and availability."
            : "Manage catalogue products, prices and availability."
        }
        branchLabel={branchLabel}
        canChangeStore={access.catalogAdmin && stores.length > 0}
        storeOptions={stores}
        storeId={branchId}
        onStoreChange={setBranchId}
        onViewPos={() => navigate("checkout")}
      />
      <MenuItemMetricGrid>
        <MenuItemMetricCard label="Total items" value={metrics.total} icon={Package} tone="emerald" />
        <MenuItemMetricCard label="Active" value={metrics.active} icon={CheckCircle2} tone="emerald" />
        <MenuItemMetricCard label="Inactive" value={metrics.inactive} icon={PauseCircle} tone="orange" />
        {access.fnb && access.recipes ? (
          <MenuItemMetricCard label="With recipe" value={metrics.withRecipe} icon={ChefHat} tone="orange" />
        ) : null}
        {access.fnb ? (
          <MenuItemMetricCard label="With portions" value={metrics.withPortions} icon={Layers} tone="violet" />
        ) : null}
      </MenuItemMetricGrid>
      {error ? <Banner tone="error">{error}</Banner> : null}
      {actionError ? <Banner tone="error">{actionError}</Banner> : null}
      {message ? <Banner tone="ok">{message}</Banner> : null}
      {loading ? <p className="text-sm text-zinc-500">Loading {access.fnb ? "menu items" : "products"}…</p> : null}
      <MenuItemTable
        rows={visible}
        profile={access.profile}
        currency={currency}
        fnb={access.fnb}
        recipes={access.recipes}
        query={q}
        onQuery={setQ}
        onSearchCommit={() => flush()}
        filters={tableFilters}
        canWrite={access.pharmacyCatalogue}
        online={access.online}
        busy={busy}
        availabilityState={availabilityState}
        onAvailability={(product, next) => void setActive(product, next)}
        onEdit={setEditing}
        onToggleActive={(product) => void setActive(product)}
        onDelete={(product) => void removeProduct(product)}
        toolbarActions={
          <MenuItemToolbar
            canManage={access.manage}
            canAdd={access.pharmacyCatalogue}
            online={access.online}
            query={debounced}
            addLabel={access.fnb ? "Add Menu Item" : "Add product"}
            onRefresh={reload}
            onAdd={() => setEditing("new")}
            onNotice={setMessage}
            onChanged={reload}
          />
        }
      />
      {editing ? (
        <MenuItemFormModal
          access={access}
          product={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(text) => {
            setEditing(null);
            setMessage(text);
            requestCatalogueSync();
            reload();
          }}
        />
      ) : null}
    </section>
  );
}


export { CategoriesPanel } from "./categories";
export { BrandsPanel } from "./brands";
export { ModifiersPanel } from "./modifiers";

export function ModelsPanel(access: WorkspaceAccess) {
  const load = useCallback(() => inventoryApi.models(), []);
  const { data, error, loading, reload } = useResource(load, access.online);
  const [name, setName] = useState("");
  const [brandId, setBrandId] = useState("");
  const [subId, setSubId] = useState("");
  const [brands, setBrands] = useState<{ id: string; name: string }[]>([]);
  const [subs, setSubs] = useState<{ id: string; name: string }[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  useEffect(() => {
    if (!access.online) return;
    void inventoryApi.brands().then(setBrands).catch(() => undefined);
    void inventoryApi.categories().then((rows) => setSubs(rows.flatMap((row) => row.sub_categories))).catch(() => undefined);
  }, [access.online]);
  return (
    <section className="space-y-3">
      {access.catalogAdmin ? (
        <form
          className="grid items-center gap-2 md:grid-cols-4"
          onSubmit={(event) => {
            event.preventDefault();
            void inventoryApi.createModel({ name, brand_id: brandId, sub_category_id: subId }).then(() => {
              setName("");
              reload();
            }).catch((caught) => setFormError(inventoryError(caught, "Could not create the model.")));
          }}
        >
          <input className={control} placeholder="Model name" value={name} onChange={(event) => setName(event.target.value)} required />
          <select className={control} value={brandId} onChange={(event) => setBrandId(event.target.value)} required>
            <option value="">Brand</option>
            {brands.map((brand) => <option key={brand.id} value={brand.id}>{brand.name}</option>)}
          </select>
          <select className={control} value={subId} onChange={(event) => setSubId(event.target.value)} required>
            <option value="">Sub-category</option>
            {subs.map((sub) => <option key={sub.id} value={sub.id}>{sub.name}</option>)}
          </select>
          <PrimaryButton type="submit" disabled={!access.online}>Add model</PrimaryButton>
        </form>
      ) : null}
      {error ? <Banner tone="error">{error}</Banner> : null}
      {formError ? <Banner tone="error">{formError}</Banner> : null}
      {loading ? <p className="text-sm text-zinc-500">Loading models…</p> : null}
      <Table headers={["Model", "Brand", "Code"]}>
        {(data ?? []).map((model) => (
          <tr key={model.id}>
            <td className="px-3 py-2">{model.name}</td>
            <td className="px-3 py-2">{model.brand_name}</td>
            <td className="px-3 py-2">{model.code || "—"}</td>
          </tr>
        ))}
      </Table>
    </section>
  );
}

export { UnitsPanel } from "./units";

export function PricingPanel(access: WorkspaceAccess) {
  const { navigate } = useShell();
  const currency = useBusinessCurrency();
  const store = activeStore();
  const canPrice = access.manage || access.canPrice;
  const canSeeCost = access.canAdjust || access.manage;
  const [q, setQ] = useState("");
  const { debounced, flush } = useDebouncedSearch(q);
  const [filters, setFilters] = useState<PricingFilters>(EMPTY_PRICING_FILTERS);
  const [message, setMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [editing, setEditing] = useState<PricingDisplayRow | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [branchId, setBranchId] = useState(access.storeId ?? store.id);
  const [stores, setStores] = useState<StoreRow[]>([]);
  const [changes, setChanges] = useState<PriceChangeRow[] | null>(null);

  useEffect(() => {
    if (!access.online || !access.catalogAdmin) return;
    void inventoryApi.stores().then(setStores).catch(() => setStores([]));
  }, [access.catalogAdmin, access.online]);

  useEffect(() => {
    if (!access.online) {
      setChanges(null);
      return;
    }
    void inventoryApi
      .priceChanges()
      .then(setChanges)
      .catch(() => setChanges(null));
  }, [access.online]);

  const loadStoreId = access.catalogAdmin ? branchId || access.storeId : access.storeId;
  const load = useCallback(async () => {
    let matrix;
    try {
      matrix = await inventoryApi.pricing({ q: debounced, limit: 1000 });
    } catch {
      const products = await inventoryApi.products({ limit: 500, store_id: loadStoreId, q: debounced || null });
      return {
        currency,
        brands: [] as string[],
        rows: products.map(
          (product): PricingDisplayRow => ({
            product_id: product.id,
            sku: product.sku,
            name: product.name,
            brand: product.brand ?? null,
            category: product.category ?? "",
            category_id: product.category_id ?? null,
            is_serialized: false,
            retail_price_cents: product.price_cents,
            min_order_quantity: 1,
            sellable_units: [],
            prices: [],
            thumb_url: product.thumb_url,
            image_url: product.image_url,
            is_active: product.is_active,
            has_recipe: product.has_recipe,
            price_options: product.price_options,
            unit_cost_cents: product.unit_cost_cents,
          }),
        ),
      };
    }
    const products = await inventoryApi
      .products({ limit: 500, store_id: loadStoreId, q: debounced || null })
      .catch(() => [] as ProductRow[]);
    const byId = new Map(products.map((product) => [product.id, product]));
    return {
      currency: matrix.currency || currency,
      brands: matrix.brands ?? [],
      rows: matrix.rows.map((row): PricingDisplayRow => {
        const product = byId.get(row.product_id);
        return {
          ...row,
          thumb_url: product?.thumb_url,
          image_url: product?.image_url,
          is_active: product?.is_active,
          has_recipe: product?.has_recipe,
          price_options: product?.price_options,
          unit_cost_cents: canSeeCost ? product?.unit_cost_cents ?? null : null,
          updated_at: product?.updated_at ?? null,
        };
      }),
    };
  }, [canSeeCost, currency, debounced, loadStoreId]);
  const { data, error, loading, reload } = useResource(load, access.online);

  const rows = Array.isArray(data?.rows) ? data.rows : [];
  const moneyCurrency = data?.currency || currency;
  const metrics = useMemo(() => pricingMetrics(rows, changes), [changes, rows]);
  const categories = useMemo(
    () =>
      [...new Set(rows.map((row) => row.category?.trim()).filter((name): name is string => Boolean(name)))].sort((a, b) =>
        a.localeCompare(b),
      ),
    [rows],
  );
  const brands = useMemo(
    () =>
      [...new Set([...(data?.brands ?? []), ...rows.map((row) => row.brand).filter((name): name is string => Boolean(name))])].sort(
        (a, b) => a.localeCompare(b),
      ),
    [data?.brands, rows],
  );
  const visible = useMemo(() => filterPricingRows(rows, filters), [filters, rows]);
  const tableFilters = useMemo(
    () =>
      pricingTableFilters(
        filters,
        categories,
        brands,
        { showPortions: access.fnb, showBrand: !access.fnb && brands.length > 0 },
        setFilters,
      ),
    [access.fnb, brands, categories, filters],
  );
  const selectedRows = useMemo(() => visible.filter((row) => selectedIds.has(row.product_id)), [selectedIds, visible]);
  const branchLabel = `${store.name || "Branch"} · ${profileSpec(access.profile).shortLabel}`;

  function saved(text: string) {
    setEditing(null);
    setBulkOpen(false);
    setSelectedIds(new Set());
    setMessage(text);
    setActionError(null);
    requestCatalogueSync();
    reload();
    if (access.online) {
      void inventoryApi
        .priceChanges()
        .then(setChanges)
        .catch(() => setChanges(null));
    }
  }

  return (
    <section className="space-y-[var(--pos-space-4)]">
      <PricingPageHeader
        branchLabel={branchLabel}
        canChangeStore={access.catalogAdmin && stores.length > 0}
        storeOptions={stores}
        storeId={branchId}
        onStoreChange={setBranchId}
        onViewPos={() => navigate("checkout")}
      />
      <PricingMetricGrid>
        <PricingMetricCard label="Priced items" value={metrics.pricedItems} icon={Tag} tone="emerald" />
        <PricingMetricCard label="With portions" value={metrics.withPortions} icon={Layers} tone="violet" />
        <PricingMetricCard
          label="Price increases (30d)"
          value={metrics.increases30d ?? "—"}
          icon={ArrowUpRight}
          tone="orange"
        />
        <PricingMetricCard
          label="Price decreases (30d)"
          value={metrics.decreases30d ?? "—"}
          icon={ArrowDownRight}
          tone="emerald"
        />
      </PricingMetricGrid>
      {error ? <Banner tone="error">{error}</Banner> : null}
      {actionError ? <Banner tone="error">{actionError}</Banner> : null}
      {message ? <Banner tone="ok">{message}</Banner> : null}
      {loading ? <p className="text-sm text-zinc-500">Loading prices…</p> : null}
      <PricingTable
        rows={visible}
        profile={access.profile}
        currency={moneyCurrency}
        fnb={access.fnb}
        query={q}
        onQuery={setQ}
        onSearchCommit={() => flush()}
        filters={tableFilters}
        canPrice={canPrice}
        canSeeCost={canSeeCost}
        online={access.online}
        busy={false}
        selected={selectedIds}
        onToggleSelected={(id) =>
          setSelectedIds((current) => {
            const next = new Set(current);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
          })
        }
        onToggleAll={(ids, select) =>
          setSelectedIds((current) => {
            const next = new Set(current);
            for (const id of ids) {
              if (select) next.add(id);
              else next.delete(id);
            }
            return next;
          })
        }
        onEdit={setEditing}
        onHistory={() => {
          try {
            sessionStorage.setItem(INVENTORY_TAB_HANDOFF, "price-changes");
          } catch {
            /* ignore */
          }
          navigate("inventory");
          window.dispatchEvent(new Event("ai-pos-inventory-tab"));
        }}
        toolbarActions={
          <PricingToolbar
            canManageWorkbook={access.manage}
            canPrice={canPrice}
            online={access.online}
            query={debounced}
            selectedCount={selectedIds.size}
            onRefresh={reload}
            onBulk={() => setBulkOpen(true)}
            onUpdatePrice={() => {
              const first = selectedRows[0] ?? visible[0] ?? null;
              if (first) setEditing(first);
              else setMessage("Select a priced item to update, or wait for the list to load.");
            }}
            onNotice={setMessage}
            onChanged={() => {
              requestCatalogueSync();
              reload();
            }}
          />
        }
      />
      {editing ? (
        <PriceEditorModal
          row={editing}
          currency={moneyCurrency}
          fnb={access.fnb}
          online={access.online}
          onClose={() => setEditing(null)}
          onSaved={saved}
        />
      ) : null}
      {bulkOpen && selectedRows.length > 0 ? (
        <BulkPriceUpdateModal
          rows={selectedRows}
          currency={moneyCurrency}
          online={access.online}
          onClose={() => setBulkOpen(false)}
          onSaved={saved}
        />
      ) : null}
    </section>
  );
}

export function BatchesPanel({ pharmacyLots, ...access }: WorkspaceAccess & { pharmacyLots?: boolean }) {
  const load = useCallback(() => inventoryApi.batches({ store_id: access.storeId }), [access.storeId]);
  const { data, error, loading } = useResource(load, access.online);
  const [detail, setDetail] = useState<BatchDetail | null>(null);
  return (
    <section className="space-y-3">
      <Banner tone="info">
        {pharmacyLots
          ? "Manufacturer lots stay separate. Release, quarantine and recall use the lot actions, not a grocery quantity edit."
          : "Batches show the received layer, remaining quantity and expiry. Products without a batch are not given a made-up lot."}
      </Banner>
      {error ? <Banner tone="error">{error}</Banner> : null}
      {loading ? <p className="text-sm text-zinc-500">Loading batches…</p> : null}
      <Table headers={["Batch", "Store", "Supplier", "Status", "Remaining", "Sold", ""]}>
        {(data?.rows ?? []).map((batch) => (
          <tr key={batch.id}>
            <td className="px-3 py-2">{batch.batch_number}</td>
            <td className="px-3 py-2">{batch.store_name}</td>
            <td className="px-3 py-2">{batch.supplier_name ?? "—"}</td>
            <td className="px-3 py-2">{batch.status}</td>
            <td className="px-3 py-2">{batch.units_remaining}</td>
            <td className="px-3 py-2">{batch.units_sold}</td>
            <td className="px-3 py-2">
              <button type="button" className="font-semibold text-primary-600" onClick={() => void inventoryApi.batch(batch.id).then(setDetail)}>Lines</button>
            </td>
          </tr>
        ))}
      </Table>
      {detail ? (
        <Drawer title={detail.batch_number} onClose={() => setDetail(null)}>
          <Table headers={["Product", "Remaining", "Expiry", "Lot", "Status"]}>
            {detail.items.map((item) => (
              <tr key={item.id}>
                <td className="px-3 py-2">{item.product_name}</td>
                <td className="px-3 py-2">{item.quantity_remaining}</td>
                <td className="px-3 py-2">{item.expiry_date ?? "—"}</td>
                <td className="px-3 py-2">{item.manufacturer_lot ?? "—"}</td>
                <td className="px-3 py-2">{item.lot_status ?? "—"}</td>
              </tr>
            ))}
          </Table>
        </Drawer>
      ) : null}
    </section>
  );
}

export function ExpiryPanel(access: WorkspaceAccess) {
  const confirm = useConfirm();
  const load = useCallback(() => inventoryApi.expiring(), []);
  const { data, error, reload } = useResource(load, access.online);
  const [message, setMessage] = useState<string | null>(null);
  return (
    <section className="space-y-3">
      {error ? <Banner tone="error">{error}</Banner> : null}
      {message ? <Banner tone="ok">{message}</Banner> : null}
      <Table headers={["Product", "Store", "Expiry", "Days", "Remaining", ""]}>
        {(data ?? []).map((row) => (
          <tr key={row.batch_item_id}>
            <td className="px-3 py-2">{row.product_name}</td>
            <td className="px-3 py-2">{row.store_code}</td>
            <td className="px-3 py-2">{row.expiry_date}</td>
            <td className="px-3 py-2">{row.days_left}</td>
            <td className="px-3 py-2">{row.quantity_remaining}</td>
            <td className="px-3 py-2">
              {access.canAdjust ? (
                <button
                  type="button"
                  className="font-semibold text-primary-600"
                  onClick={() => {
                    void confirm({ title: "Write off expired stock", message: `Remove the remaining ${row.quantity_remaining} of ${row.product_name} through the expiry ledger.`, tone: "danger" }).then((accepted) => {
                      if (!accepted || !access.online) return;
                      void inventoryApi.writeOff({ batch_item_id: row.batch_item_id }).then(() => {
                        setMessage("Expired quantity was written off through the stock ledger.");
                        reload();
                      }).catch((caught) => setMessage(inventoryError(caught, "The write-off was refused.")));
                    });
                  }}
                >
                  Write off
                </button>
              ) : null}
            </td>
          </tr>
        ))}
      </Table>
    </section>
  );
}

export function CountsPanel(access: WorkspaceAccess) {
  const storeId = access.storeId;
  const load = useCallback(() => inventoryApi.counts(storeId), [storeId]);
  const { data, error, reload } = useResource(load, access.online);
  const [open, setOpen] = useState<CountDetail | null>(null);
  const [qty, setQty] = useState("");
  const [productId, setProductId] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  return (
    <section className="space-y-3">
      {access.canAdjust && storeId ? (
        <PrimaryButton
          disabled={!access.online}
          onClick={() => {
            void inventoryApi.createCount({ store_id: storeId, blind: true, note: "Register count" }).then((count) => {
              setOpen(count);
              reload();
            }).catch((caught) => setMessage(inventoryError(caught, "Could not start a count.")));
          }}
        >
          Start stock count
        </PrimaryButton>
      ) : null}
      {!access.online ? <Banner tone="info">A formal stock count needs a connection. A simple count can be saved from Adjust stock.</Banner> : null}
      {error ? <Banner tone="error">{error}</Banner> : null}
      {message ? <Banner tone="info">{message}</Banner> : null}
      <Table headers={["Count", "Store", "Status", ""]}>
        {(data ?? []).map((count) => (
          <tr key={count.id}>
            <td className="px-3 py-2">{count.number}</td>
            <td className="px-3 py-2">{count.store_name}</td>
            <td className="px-3 py-2">{count.status}</td>
            <td className="px-3 py-2"><button type="button" className="font-semibold text-primary-600" onClick={() => void inventoryApi.count(count.id).then(setOpen)}>Open</button></td>
          </tr>
        ))}
      </Table>
      {open ? (
        <Drawer title={open.number} onClose={() => setOpen(null)}>
          <p className="mb-2 text-sm">Status {open.status}. Variances post through the stock ledger when the count is approved.</p>
          <Table headers={["Product", "Counted", "Expected", "Variance"]}>
            {open.lines.map((line) => (
              <tr key={line.product_id}>
                <td className="px-3 py-2">{line.name}</td>
                <td className="px-3 py-2">{line.counted_qty ?? "—"}</td>
                <td className="px-3 py-2">{line.expected_qty ?? "Hidden"}</td>
                <td className="px-3 py-2">{line.variance ?? "—"}</td>
              </tr>
            ))}
          </Table>
          {open.status === "OPEN" ? (
            <form
              className="mt-3 space-y-2"
              onSubmit={(event) => {
                event.preventDefault();
                void inventoryApi.recordCount(open.id, [{ product_id: productId, counted_qty: Number(qty) }]).then(setOpen).catch((caught) => setMessage(inventoryError(caught, "Could not save the count.")));
              }}
            >
              <ProductSelect storeId={storeId} online={access.online} value={productId} onChange={setProductId} />
              <Field label="Counted quantity"><input className={control} inputMode="numeric" value={qty} onChange={(event) => setQty(event.target.value)} required /></Field>
              <PrimaryButton type="submit" disabled={!access.online}>Save draft line</PrimaryButton>
              <QuietButton onClick={() => void inventoryApi.submitCount(open.id).then(setOpen)}>Submit</QuietButton>
            </form>
          ) : null}
          {open.can_review && access.canAdjust ? (
            <div className="mt-3">
              <PrimaryButton disabled={!access.online} onClick={() => void inventoryApi.reviewCount(open.id, "post").then(setOpen)}>Approve and post</PrimaryButton>
            </div>
          ) : null}
        </Drawer>
      ) : null}
    </section>
  );
}

export function SerialsPanel(access: WorkspaceAccess) {
  const [q, setQ] = useState("");
  const { debounced, flush } = useDebouncedSearch(q);
  const [result, setResult] = useState<Awaited<ReturnType<typeof inventoryApi.serials>> | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const query = debounced.trim();
    if (query.length < 4) {
      setResult(null);
      return;
    }
    if (!access.online) return;
    let cancelled = false;
    void inventoryApi.serials(query).then((rows) => {
      if (!cancelled) setResult(rows);
    }).catch((caught) => {
      if (!cancelled) setError(inventoryError(caught, "No serial matched."));
    });
    return () => {
      cancelled = true;
    };
  }, [access.online, debounced]);
  return (
    <section className="space-y-3">
      <FilterSearch className="max-w-md" placeholder="IMEI or serial" value={q} onChange={setQ} onCommit={flush} />
      {error ? <Banner tone="error">{error}</Banner> : null}
      {result?.hint ? <Banner tone="info">{result.hint}</Banner> : null}
      <Table headers={["Identifier", "Product", "Store", "Status"]}>
        {(result?.rows ?? []).map((row) => (
          <tr key={row.id}>
            <td className="px-3 py-2 font-mono text-xs">{row.value}</td>
            <td className="px-3 py-2">{row.product_name ?? row.sku}</td>
            <td className="px-3 py-2">{row.store_code}</td>
            <td className="px-3 py-2">{row.status}</td>
          </tr>
        ))}
      </Table>
    </section>
  );
}

export function LotsPanel({ mode, ...access }: WorkspaceAccess & { mode: string }) {
  const [lotId, setLotId] = useState("");
  const [reason, setReason] = useState("");
  const [reference, setReference] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [productId, setProductId] = useState("");
  const [manufacturerLot, setManufacturerLot] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [events, setEvents] = useState<string | null>(null);
  async function run(work: () => Promise<unknown>, done: string) {
    if (!access.online || !access.manage) return;
    try {
      await work();
      setMessage(done);
    } catch (caught) {
      setMessage(inventoryError(caught, "The lot action was refused."));
    }
  }
  let form: ReactNode = null;
  if (mode === "release") {
    form = (
      <form className="space-y-2" onSubmit={(event) => { event.preventDefault(); void run(() => inventoryApi.releaseLot(lotId, reason), "Release was sent to the pharmacist check. A cashier permission does not release a lot."); }}>
        <Field label="Lot id"><input className={control} value={lotId} onChange={(event) => setLotId(event.target.value)} required /></Field>
        <Field label="Reason"><input className={control} value={reason} onChange={(event) => setReason(event.target.value)} required /></Field>
        <PrimaryButton type="submit" disabled={!access.online}>Release</PrimaryButton>
      </form>
    );
  } else if (mode === "quarantine") {
    form = (
      <form className="space-y-2" onSubmit={(event) => { event.preventDefault(); void run(() => inventoryApi.quarantineLot(lotId, reason), "Lot quarantined through the pharmacy service."); }}>
        <Field label="Lot id"><input className={control} value={lotId} onChange={(event) => setLotId(event.target.value)} required /></Field>
        <Field label="Reason"><input className={control} value={reason} onChange={(event) => setReason(event.target.value)} required /></Field>
        <PrimaryButton type="submit" disabled={!access.online}>Quarantine</PrimaryButton>
        <QuietButton onClick={() => void run(() => inventoryApi.clearQuarantine(lotId, reason), "Clearance was sent to the pharmacist check.")}>Clear quarantine</QuietButton>
      </form>
    );
  } else if (mode === "supplier-returns") {
    form = (
      <form className="space-y-2" onSubmit={(event) => { event.preventDefault(); void run(() => inventoryApi.supplierReturn({ reference, reason, lines: [{ batch_item_id: lotId, quantity: Number(quantity) }] }), "Supplier return recorded. That quantity cannot be sold."); }}>
        <Field label="Reference"><input className={control} value={reference} onChange={(event) => setReference(event.target.value)} required /></Field>
        <Field label="Lot id"><input className={control} value={lotId} onChange={(event) => setLotId(event.target.value)} required /></Field>
        <Field label="Quantity"><input className={control} value={quantity} onChange={(event) => setQuantity(event.target.value)} /></Field>
        <Field label="Reason"><input className={control} value={reason} onChange={(event) => setReason(event.target.value)} required /></Field>
        <PrimaryButton type="submit" disabled={!access.online}>Return to supplier</PrimaryButton>
      </form>
    );
  } else {
    form = (
      <form className="space-y-2" onSubmit={(event) => { event.preventDefault(); void run(() => inventoryApi.recall({ reference, source_text: reason, severity: "HIGH", reason, lots: [{ product_id: productId, manufacturer_lot: manufacturerLot }] }), "Recall opened. Sale and release of that lot stay blocked."); }}>
        <Field label="Reference"><input className={control} value={reference} onChange={(event) => setReference(event.target.value)} required /></Field>
        <ProductSelect storeId={access.storeId} online={access.online} value={productId} onChange={setProductId} />
        <Field label="Manufacturer lot"><input className={control} value={manufacturerLot} onChange={(event) => setManufacturerLot(event.target.value)} required /></Field>
        <Field label="Source and reason"><input className={control} value={reason} onChange={(event) => setReason(event.target.value)} required /></Field>
        <PrimaryButton type="submit" disabled={!access.online}>Open recall</PrimaryButton>
      </form>
    );
  }
  return (
    <section className="space-y-3">
      <Banner tone="info">These actions call the pharmacy lot service. They do not set a quantity on the product, and they still require the existing pharmacist authorization where the service demands it.</Banner>
      {form}
      {lotId ? (
        <QuietButton onClick={() => void inventoryApi.lotEvents(lotId).then((rows) => setEvents(rows.map((row) => `${row.created_at} ${row.action}`).join("\n"))).catch((caught) => setEvents(inventoryError(caught, "No events.")))}>
          Show lot events
        </QuietButton>
      ) : null}
      {message ? <Banner tone="info">{message}</Banner> : null}
      {events ? <pre className="whitespace-pre-wrap text-sm">{events}</pre> : null}
    </section>
  );
}
