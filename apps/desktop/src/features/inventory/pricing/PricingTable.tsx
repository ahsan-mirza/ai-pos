import { isMenuSkuHidden } from "@ai-pos/shared-types";
import { formatDateTime } from "@ai-pos/ui";
import { Search } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { DataTable, type DataTableColumn, type TableFilter } from "../../../components/DataTable";
import type { PricingDisplayRow } from "../api";
import { MarginIndicator } from "./MarginIndicator";
import { PriceDisplay } from "./PriceDisplay";
import { pricingRowActions, PricingActionsMenu } from "./PricingActionsMenu";
import { PricingCategoryBadge, PricingPortionBadge, PricingRowIdentity, PricingStatusBadge } from "./PricingRow";

export function PricingTable({
  rows,
  profile,
  currency,
  fnb,
  query,
  onQuery,
  onSearchCommit,
  filters,
  canPrice,
  canSeeCost,
  online,
  busy,
  selected,
  onToggleSelected,
  onToggleAll,
  onEdit,
  onHistory,
  toolbarActions,
}: {
  rows: readonly PricingDisplayRow[];
  profile: string;
  currency: string;
  fnb: boolean;
  query: string;
  onQuery: (value: string) => void;
  onSearchCommit?: (value: string) => void;
  filters: TableFilter[];
  canPrice: boolean;
  canSeeCost: boolean;
  online: boolean;
  busy: boolean;
  selected: ReadonlySet<string>;
  onToggleSelected: (id: string) => void;
  onToggleAll: (ids: string[], select: boolean) => void;
  onEdit: (row: PricingDisplayRow) => void;
  onHistory?: (row: PricingDisplayRow) => void;
  toolbarActions?: ReactNode;
}) {
  const hideSku = isMenuSkuHidden(profile);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const allIds = rows.map((row) => row.product_id);
  const allSelected = allIds.length > 0 && allIds.every((id) => selected.has(id));

  const columns = useMemo(() => {
    const cols: DataTableColumn<PricingDisplayRow>[] = [
      {
        id: "select",
        header: (
          <input
            type="checkbox"
            aria-label="Select all visible prices"
            checked={allSelected}
            onChange={(event) => onToggleAll(allIds, event.target.checked)}
            className="h-4 w-4 rounded border-zinc-300"
          />
        ) as unknown as string,
        className: "w-10",
        cell: (row) => (
          <input
            type="checkbox"
            aria-label={`Select ${row.name}`}
            checked={selected.has(row.product_id)}
            onChange={() => onToggleSelected(row.product_id)}
            className="h-4 w-4 rounded border-zinc-300"
          />
        ),
      },
      {
        id: "name",
        header: fnb ? "Menu Item" : "Product",
        cell: (row) => <PricingRowIdentity row={row} />,
      },
    ];
    if (!hideSku) {
      cols.push({
        id: "sku",
        header: "SKU",
        cell: (row) => <span className="font-mono text-xs">{row.sku || "—"}</span>,
      });
    }
    cols.push(
      {
        id: "category",
        header: "Category",
        cell: (row) => <PricingCategoryBadge category={row.category} />,
      },
      {
        id: "portions",
        header: "Portions",
        align: "center",
        cell: (row) => <PricingPortionBadge row={row} />,
      },
      {
        id: "price",
        header: `Current Price (${currency})`,
        align: "right",
        cell: (row) => <PriceDisplay cents={row.retail_price_cents} currency={currency} />,
      },
    );
    if (canSeeCost) {
      cols.push(
        {
          id: "cost",
          header: `Cost (${currency})`,
          align: "right",
          className: "hidden md:table-cell",
          cell: (row) => <PriceDisplay cents={row.unit_cost_cents} currency={currency} />,
        },
        {
          id: "margin",
          header: "Margin",
          className: "hidden lg:table-cell",
          cell: (row) => <MarginIndicator priceCents={row.retail_price_cents} costCents={row.unit_cost_cents} />,
        },
      );
    }
    cols.push(
      {
        id: "updated",
        header: "Last Updated",
        className: "hidden xl:table-cell",
        cell: (row) =>
          row.updated_at ? (
            <span className="whitespace-nowrap text-sm text-zinc-600 dark:text-zinc-300">{formatDateTime(row.updated_at)}</span>
          ) : (
            "—"
          ),
      },
      {
        id: "status",
        header: "Status",
        cell: (row) => <PricingStatusBadge active={row.is_active !== false} />,
      },
      {
        id: "actions",
        header: "",
        align: "right",
        cell: (row) => (
          <PricingActionsMenu
            row={row}
            actions={pricingRowActions({
              row,
              canPrice,
              online,
              busy,
              onEdit,
              onHistory,
            })}
          />
        ),
      },
    );
    return cols;
  }, [
    allIds,
    allSelected,
    busy,
    canPrice,
    canSeeCost,
    currency,
    fnb,
    hideSku,
    onEdit,
    onHistory,
    onToggleAll,
    onToggleSelected,
    online,
    selected,
  ]);

  return (
    <DataTable
      aria-label="Pricing"
      variant="flush"
      className="min-w-0 overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
      minWidth="48rem"
      columns={columns}
      data={[...rows]}
      getRowId={(row) => row.product_id}
      toolbar={{
        search: {
          value: query,
          label: hideSku ? "Search menu item or barcode" : "Search menu item, SKU or barcode",
          placeholder: hideSku ? "Search menu item or barcode..." : "Search menu item, SKU or barcode...",
          onChange: onQuery,
          onSubmit: onSearchCommit,
        },
        filters,
        actions: toolbarActions,
        onFiltersCommit: () => setPage(1),
      }}
      emptyState={{
        icon: Search,
        title: query.trim() ? "No prices match this search." : "No priced items yet",
      }}
      pagination={{
        mode: "client",
        currentPage: page,
        pageSize,
        onPageChange: setPage,
        onPageSizeChange: (size) => {
          setPageSize(size);
          setPage(1);
        },
        resetKey: [query, filters.map((filter) => `${filter.id}:${filter.value}`).join("|")],
      }}
    />
  );
}
