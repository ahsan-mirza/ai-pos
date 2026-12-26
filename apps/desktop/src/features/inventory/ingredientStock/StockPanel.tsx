import type { StockRow } from "@ai-pos/shared-types";
import { DataTable, RowActionsMenu, type DataTableColumn } from "../../../components/DataTable";
import { useDebouncedSearch } from "../../../components/shell/posControls";
import {
  AlertTriangle,
  Download,
  History,
  Package,
  PackageX,
  Pencil,
  RefreshCw,
  Store,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { inventoryApi, type StoreRow } from "../api";
import type { WorkspaceAccess } from "../panels";
import { useResource } from "../resource";
import { Banner } from "../ui";
import { InventoryEmptyState } from "./InventoryEmptyState";
import { InventoryMetricCard } from "./InventoryMetricCard";
import { InventoryPageHeader, MenuAvailabilityButton } from "./InventoryPageHeader";
import { MovementHistoryDrawer } from "./MovementHistoryDrawer";
import { StockAdjustmentModal } from "./StockAdjustmentModal";
import { StockStatusBadge } from "./StockStatusBadge";

function qtyLabel(row: StockRow, value: number): string {
  if (row.sold_by_weight) return `${value} g`;
  return String(value);
}

function unitOf(row: StockRow): string {
  if (row.sold_by_weight) return "g";
  return "u";
}

export function StockPanel({
  access,
  onOpenPurchaseOrders,
}: {
  access: WorkspaceAccess;
  onOpenPurchaseOrders?: () => void;
}) {
  const [q, setQ] = useState("");
  const { debounced, flush } = useDebouncedSearch(q);
  const [status, setStatus] = useState("");
  const [category, setCategory] = useState("");
  const [view, setView] = useState<"stock" | "menu">("stock");
  const [scopeStoreId, setScopeStoreId] = useState<string | null>(access.storeId);
  const [stores, setStores] = useState<StoreRow[]>([]);
  const [adjust, setAdjust] = useState<StockRow | null | "pick">(null);
  const [history, setHistory] = useState<StockRow | null>(null);
  const [error, setError] = useState<string | null>(null);
  const stockView = access.fnb ? view : "stock";
  const title = access.fnb ? "Ingredient stock" : "Stock";
  const description = access.fnb
    ? "Track ingredient quantities, availability and reorder levels."
    : "Track on-hand quantities, availability and reorder levels.";

  useEffect(() => {
    setScopeStoreId(access.storeId);
  }, [access.storeId]);

  useEffect(() => {
    void inventoryApi
      .stores()
      .then((rows) => setStores(Array.isArray(rows) ? rows : []))
      .catch(() => setStores([]));
  }, []);

  const load = useCallback(
    () =>
      inventoryApi.stock({
        store_id: scopeStoreId,
        q: debounced,
        status: status || null,
        view: stockView,
      }),
    [scopeStoreId, debounced, status, stockView],
  );
  const { data, error: loadError, loading, reload } = useResource(load, true);

  useEffect(() => {
    void inventoryApi
      .refreshStock({
        store_id: scopeStoreId,
        q: debounced,
        status: status || null,
        view: stockView,
      })
      .then((updated) => {
        if (updated) reload();
      });
  }, [debounced, reload, scopeStoreId, status, stockView]);
  const notice = error ?? loadError;

  const allRows = data?.rows ?? [];
  const categories = useMemo(() => {
    const names = new Set<string>();
    for (const row of allRows) {
      if (row.category.trim()) names.add(row.category.trim());
    }
    return [...names].sort((a, b) => a.localeCompare(b));
  }, [allRows]);

  const rows = useMemo(() => {
    if (!category) return allRows;
    return allRows.filter((row) => row.category === category);
  }, [allRows, category]);

  const branchLabel =
    (Array.isArray(stores) ? stores : []).find((store) => store.id === scopeStoreId)?.name ??
    (scopeStoreId ? "This branch" : "All stores");

  const branchOptions =
    access.storeId === null
      ? [{ id: "", label: "All stores" }, ...(Array.isArray(stores) ? stores : []).map((store) => ({ id: store.id, label: `${store.name}` }))]
      : undefined;

  const columns: DataTableColumn<StockRow>[] = useMemo(
    () => [
      {
        id: "ingredient",
        header: access.fnb ? "Ingredient" : "Product",
        cell: (row) => (
          <span className="flex min-w-0 items-center gap-2.5">
            <span className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-zinc-100 text-zinc-400 dark:bg-zinc-800">
              {row.thumb_url ? (
                <img src={row.thumb_url} alt="" className="h-full w-full object-cover" />
              ) : (
                <Package className="h-4 w-4" aria-hidden="true" />
              )}
            </span>
            <span className="min-w-0">
              <span className="block truncate font-semibold text-zinc-950 dark:text-white">{row.name}</span>
              <span className="block text-xs text-zinc-500">{unitOf(row)}</span>
            </span>
          </span>
        ),
        sortValue: (row) => row.name,
      },
      {
        id: "sku",
        header: "SKU",
        cell: (row) => <span className="font-mono text-xs">{row.sku || "—"}</span>,
        sortValue: (row) => row.sku,
      },
      {
        id: "category",
        header: "Category",
        cell: (row) => (
          <span className="inline-flex max-w-[10rem] truncate rounded-full bg-primary-500/10 px-2.5 py-1 text-[0.6875rem] font-semibold text-primary-700 dark:text-primary-300">
            {row.category || "Uncategorized"}
          </span>
        ),
        sortValue: (row) => row.category,
      },
      {
        id: "branch",
        header: "Branch",
        cell: (row) => row.store_name ?? "All",
        sortValue: (row) => row.store_name ?? "",
      },
      {
        id: "on_hand",
        header: "On hand",
        align: "right",
        cell: (row) => <span className="tabular-nums">{qtyLabel(row, row.quantity_on_hand)}</span>,
        sortValue: (row) => row.quantity_on_hand,
      },
      {
        id: "reserved",
        header: "Reserved",
        align: "right",
        cell: (row) => <span className="tabular-nums">{qtyLabel(row, row.quantity_reserved)}</span>,
        sortValue: (row) => row.quantity_reserved,
      },
      {
        id: "available",
        header: "Available",
        align: "right",
        cell: (row) => <span className="tabular-nums font-semibold">{qtyLabel(row, row.quantity_available)}</span>,
        sortValue: (row) => row.quantity_available,
      },
      {
        id: "reorder",
        header: "Reorder level",
        align: "right",
        cell: (row) => <span className="tabular-nums">{qtyLabel(row, row.min_reorder_level)}</span>,
        sortValue: (row) => row.min_reorder_level,
      },
      {
        id: "status",
        header: "Status",
        cell: (row) => <StockStatusBadge status={row.status} />,
        sortValue: (row) => row.status,
      },
      {
        id: "actions",
        header: "",
        align: "right",
        cell: (row) => (
          <RowActionsMenu
            label={`Actions for ${row.name}`}
            actions={[
              {
                id: "history",
                label: "History",
                icon: History,
                onSelect: () => setHistory(row),
              },
              {
                id: "adjust",
                label: "Adjust stock",
                icon: Pencil,
                hidden: !access.canAdjust || !row.store_id,
                onSelect: () => setAdjust(row),
              },
            ]}
          />
        ),
      },
    ],
    [access.canAdjust, access.fnb],
  );

  return (
    <section className="flex min-h-0 min-w-0 flex-col gap-3" data-ingredient-stock="panel">
      <InventoryPageHeader
        title={title}
        description={description}
        branchLabel={branchLabel}
        branchId={scopeStoreId}
        branchOptions={branchOptions}
        onBranchChange={access.storeId === null ? setScopeStoreId : undefined}
        menuAvailability={
          access.fnb ? (
            <MenuAvailabilityButton active={view === "menu"} onClick={() => setView((current) => (current === "menu" ? "stock" : "menu"))} />
          ) : null
        }
      />

      <div className="flex min-w-0 flex-nowrap items-stretch gap-2 overflow-x-auto" aria-label="Stock summary">
        <InventoryMetricCard
          icon={Package}
          tone="text-emerald-700 bg-emerald-50 dark:bg-emerald-500/10 dark:text-emerald-300"
          label={stockView === "menu" ? "Portions" : "On hand"}
          value={`${data?.units_on_hand ?? "—"}${stockView === "stock" ? " (base units)" : ""}`}
        />
        <InventoryMetricCard
          icon={AlertTriangle}
          tone="text-amber-800 bg-amber-50 dark:bg-amber-500/10 dark:text-amber-300"
          label="Low stock"
          value={`${data?.low_count ?? "—"} item${data?.low_count === 1 ? "" : "s"}`}
        />
        <InventoryMetricCard
          icon={PackageX}
          tone="text-red-700 bg-red-50 dark:bg-red-500/10 dark:text-red-300"
          label="Out of stock"
          value={`${data?.out_count ?? "—"} item${data?.out_count === 1 ? "" : "s"}`}
        />
        <InventoryMetricCard
          icon={Store}
          tone="text-sky-700 bg-sky-50 dark:bg-sky-500/10 dark:text-sky-300"
          label="Scope"
          value={data?.consolidated ? "All stores" : "This store"}
        />
      </div>

      {notice ? <Banner tone="error">{notice}</Banner> : null}

      <DataTable
        aria-label={title}
        variant="flush"
        density="compact"
        stickyHeader
        className="min-h-0 min-w-0 flex-1 overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
        minWidth="56rem"
        data={rows}
        columns={columns}
        getRowId={(row) => `${row.product_id}-${row.store_id ?? "all"}`}
        isLoading={loading}
        emptyState={<InventoryEmptyState />}
        pagination={{ mode: "client", pageSize: 10, pageSizeOptions: [10, 25, 50] }}
        toolbar={{
          search: {
            value: q,
            onChange: setQ,
            onSubmit: flush,
            placeholder: access.fnb ? "Search ingredient, SKU or barcode…" : "Search product, SKU or barcode…",
            label: "Search stock",
          },
          filters: [
            {
              id: "status",
              label: "Status",
              value: status,
              onChange: setStatus,
              kind: "select",
              options: [
                { value: "", label: "All statuses" },
                { value: "low", label: "Low stock" },
                { value: "out", label: "Out of stock" },
                { value: "over", label: "Overstock" },
              ],
            },
            {
              id: "category",
              label: "Category",
              value: category,
              onChange: setCategory,
              kind: "select",
              options: [{ value: "", label: "All categories" }, ...categories.map((name) => ({ value: name, label: name }))],
            },
          ],
          actions: (
            <div className="flex flex-wrap items-center gap-2" data-ingredient-stock="toolbar-actions">
              <button
                type="button"
                disabled={loading}
                onClick={() => reload()}
                aria-label="Refresh"
                title="Refresh"
                className="box-border inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-800 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              >
                <RefreshCw size={16} aria-hidden="true" />
              </button>
              {access.canAdjust ? (
                <button
                  type="button"
                  onClick={() => setAdjust("pick")}
                  className="box-border inline-flex h-11 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-sm font-semibold text-zinc-800 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                  data-adjust-stock="toolbar"
                >
                  <Pencil size={16} aria-hidden="true" />
                  Adjust stock
                </button>
              ) : null}
              {access.manage && onOpenPurchaseOrders ? (
                <button
                  type="button"
                  onClick={() => {
                    if (!access.online) {
                      setError("Purchase-order receiving needs a connection.");
                      return;
                    }
                    onOpenPurchaseOrders?.();
                  }}
                  className="box-border inline-flex h-11 items-center gap-1.5 rounded-xl bg-primary-500 px-3 text-sm font-semibold text-white shadow-sm shadow-primary-500/25"
                  data-receive-stock="toolbar"
                >
                  <Download size={16} aria-hidden="true" />
                  Receive stock
                </button>
              ) : null}
            </div>
          ),
        }}
      />

      {history ? <MovementHistoryDrawer row={history} onClose={() => setHistory(null)} /> : null}
      {adjust !== null ? (
        <StockAdjustmentModal
          row={adjust === "pick" ? null : adjust}
          pharmacy={access.pharmacy}
          online={access.online}
          storeId={scopeStoreId ?? access.storeId}
          ingredientLabel={access.fnb ? "Ingredient" : "Product"}
          onClose={() => setAdjust(null)}
          onSaved={() => {
            setAdjust(null);
            reload();
          }}
          onError={setError}
        />
      ) : null}
    </section>
  );
}
