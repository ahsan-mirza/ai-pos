import { formatMoney, isMenuSkuHidden } from "@ai-pos/shared-types";
import { Search } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import {
  DataTable,
  type DataTableColumn,
  type TableFilter,
} from "../../../components/DataTable";
import { money } from "../resource";
import type { ProductRow } from "../api";
import { MenuAvailabilitySwitch, type AvailabilitySaveState } from "./MenuAvailabilitySwitch";
import { menuItemRowActions, MenuItemActionsMenu } from "./MenuItemActionsMenu";
import {
  MenuItemCategoryBadge,
  MenuItemPortionBadge,
  MenuItemRecipeMark,
  MenuItemRowIdentity,
} from "./MenuItemRow";
import { MenuItemStatusBadge } from "./MenuItemStatusBadge";
import { portionCount } from "./menuItemMetrics";

export function MenuItemTable({
  rows,
  profile,
  currency,
  fnb,
  recipes,
  query,
  onQuery,
  onSearchCommit,
  filters,
  canWrite,
  online,
  busy,
  availabilityState,
  onAvailability,
  onEdit,
  onToggleActive,
  onDelete,
  onDuplicate,
  toolbarActions,
}: {
  rows: readonly ProductRow[];
  profile: string;
  currency: string;
  fnb: boolean;
  recipes: boolean;
  query: string;
  onQuery: (value: string) => void;
  onSearchCommit?: (value: string) => void;
  filters: TableFilter[];
  canWrite: boolean;
  online: boolean;
  busy: boolean;
  availabilityState: Record<string, AvailabilitySaveState>;
  onAvailability: (product: ProductRow, next: boolean) => void;
  onEdit: (product: ProductRow) => void;
  onToggleActive: (product: ProductRow) => void;
  onDelete: (product: ProductRow) => void;
  onDuplicate?: (product: ProductRow) => void;
  toolbarActions?: ReactNode;
}) {
  const hideSku = isMenuSkuHidden(profile);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const columns = useMemo(() => {
    const cols: DataTableColumn<ProductRow>[] = [
      {
        id: "name",
        header: fnb ? "Menu Item" : "Product",
        cell: (product) => <MenuItemRowIdentity product={product} />,
      },
    ];
    if (!hideSku) {
      cols.push({
        id: "sku",
        header: "SKU",
        cell: (product) => <span className="font-mono text-xs">{product.sku || "—"}</span>,
      });
    }
    if (!fnb) {
      cols.push({
        id: "barcode",
        header: "Barcode",
        className: "hidden lg:table-cell",
        cell: (product) => product.barcode || "—",
      });
      if (profile === "retail_fashion" || profile === "electronics") {
        cols.push({
          id: "brand",
          header: "Brand",
          className: "hidden xl:table-cell",
          cell: (product) => product.brand || "—",
        });
      }
    }
    cols.push(
      {
        id: "category",
        header: "Category",
        cell: (product) => <MenuItemCategoryBadge category={product.category} />,
      },
      {
        id: "price",
        header: `Price (${currency})`,
        align: "right",
        cell: (product) => (
          <span className="tabular-nums">
            {product.currency ? formatMoney(product.price_cents, product.currency) : money(product.price_cents)}
          </span>
        ),
      },
    );
    if (fnb) {
      cols.push({
        id: "cost",
        header: `Cost (${currency})`,
        align: "right",
        className: "hidden md:table-cell",
        cell: (product) =>
          product.unit_cost_cents != null ? (
            <span className="tabular-nums">{formatMoney(product.unit_cost_cents, product.currency ?? currency)}</span>
          ) : (
            "—"
          ),
      });
      cols.push({
        id: "portions",
        header: "Portions",
        align: "center",
        cell: (product) => <MenuItemPortionBadge count={portionCount(product)} />,
      });
      if (recipes) {
        cols.push({
          id: "recipe",
          header: "Recipe",
          cell: (product) => <MenuItemRecipeMark hasRecipe={product.has_recipe === true} />,
        });
      }
    } else {
      cols.push({
        id: "stock",
        header: "Stock",
        align: "right",
        cell: (product) => <span className="tabular-nums">{product.stock_quantity ?? "—"}</span>,
      });
    }
    cols.push(
      {
        id: "status",
        header: "Status",
        cell: (product) => <MenuItemStatusBadge active={product.is_active !== false} />,
      },
      {
        id: "availability",
        header: "Availability",
        cell: (product) => (
          <MenuAvailabilitySwitch
            checked={product.is_active !== false}
            disabled={!canWrite || !online}
            state={availabilityState[product.id] ?? "idle"}
            label={`Availability for ${product.name}`}
            onChange={(next) => onAvailability(product, next)}
          />
        ),
      },
      {
        id: "actions",
        header: "",
        align: "right",
        cell: (product) => (
          <MenuItemActionsMenu
            product={product}
            actions={menuItemRowActions({
              product,
              busy,
              online,
              canWrite,
              onEdit,
              onToggleActive,
              onDelete,
              onDuplicate,
            })}
          />
        ),
      },
    );
    return cols;
  }, [
    availabilityState,
    busy,
    canWrite,
    currency,
    fnb,
    hideSku,
    onAvailability,
    onDelete,
    onDuplicate,
    onEdit,
    onToggleActive,
    online,
    profile,
    recipes,
  ]);

  return (
    <DataTable
      aria-label={fnb ? "Menu items" : "Products"}
      variant="flush"
      className="min-w-0 overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
      minWidth="48rem"
      columns={columns}
      data={[...rows]}
      getRowId={(product) => product.id}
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
        title: query.trim() ? "No menu items match this search." : fnb ? "No menu items yet" : "No products yet",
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
