import { formatDateTime } from "@ai-pos/ui";
import { Search } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { DataTable, type DataTableColumn, type TableFilter } from "../../../components/DataTable";
import type { BrandRow } from "../api";
import { BrandActionsMenu, brandRowActions } from "./BrandActionsMenu";
import { BrandDescription, BrandItemCount, BrandRowIdentity } from "./BrandRow";

export function BrandsDataTable({
  rows,
  itemLabel,
  searchPlaceholder,
  showModels,
  query,
  onQuery,
  filters,
  canWrite,
  online,
  busy,
  onEdit,
  onDelete,
  toolbarActions,
}: {
  rows: readonly BrandRow[];
  itemLabel: string;
  searchPlaceholder: string;
  showModels: boolean;
  query: string;
  onQuery: (value: string) => void;
  filters: TableFilter[];
  canWrite: boolean;
  online: boolean;
  busy: boolean;
  onEdit: (brand: BrandRow) => void;
  onDelete: (brand: BrandRow) => void;
  toolbarActions?: ReactNode;
}) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const columns = useMemo(() => {
    const cols: DataTableColumn<BrandRow>[] = [
      {
        id: "name",
        header: "Brand",
        cell: (brand) => <BrandRowIdentity brand={brand} />,
      },
      {
        id: "description",
        header: "Description",
        className: "hidden md:table-cell",
        cell: (brand) => <BrandDescription description={brand.description} />,
      },
      {
        id: "items",
        header: itemLabel,
        align: "right",
        cell: (brand) => (
          <BrandItemCount
            products={brand.product_count ?? 0}
            models={brand.model_count ?? 0}
            showModels={showModels}
          />
        ),
      },
      {
        id: "created",
        header: "Created",
        className: "hidden xl:table-cell",
        cell: (brand) =>
          brand.created_at ? (
            <span className="whitespace-nowrap text-sm text-zinc-600 dark:text-zinc-300">
              {formatDateTime(brand.created_at)}
            </span>
          ) : (
            <span className="text-zinc-400">—</span>
          ),
      },
      {
        id: "actions",
        header: "",
        align: "right",
        cell: (brand) => (
          <BrandActionsMenu
            brand={brand}
            actions={brandRowActions({
              brand,
              busy,
              online,
              canWrite,
              onEdit,
              onDelete,
            })}
          />
        ),
      },
    ];
    return cols;
  }, [busy, canWrite, itemLabel, onDelete, onEdit, online, showModels]);

  return (
    <DataTable
      aria-label="Brands"
      variant="flush"
      className="min-w-0 overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
      minWidth="48rem"
      columns={columns}
      data={[...rows]}
      getRowId={(brand) => brand.id}
      toolbar={{
        search: {
          value: query,
          label: "Search brands",
          placeholder: searchPlaceholder,
          onChange: onQuery,
        },
        filters,
        actions: toolbarActions,
        onFiltersCommit: () => setPage(1),
      }}
      emptyState={{
        icon: Search,
        title: query.trim() ? "No brands match this search." : "No brands yet",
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
