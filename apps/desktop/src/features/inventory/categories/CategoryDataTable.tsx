import { formatDateTime } from "@ai-pos/ui";
import { Search } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { DataTable, type DataTableColumn, type TableFilter } from "../../../components/DataTable";
import type { CategoryRow } from "../api";
import { CategoryActionsMenu, categoryRowActions } from "./CategoryActionsMenu";
import { CategoryDescription, CategoryItemCount, CategoryRowIdentity } from "./CategoryRow";
import { CategoryStatusBadge } from "./CategoryStatusBadge";

export function CategoryDataTable({
  rows,
  itemLabel,
  query,
  onQuery,
  filters,
  canWrite,
  online,
  busy,
  onEdit,
  onAddSub,
  onToggleActive,
  onDelete,
  toolbarActions,
}: {
  rows: readonly CategoryRow[];
  itemLabel: string;
  query: string;
  onQuery: (value: string) => void;
  filters: TableFilter[];
  canWrite: boolean;
  online: boolean;
  busy: boolean;
  onEdit: (category: CategoryRow) => void;
  onAddSub: (category: CategoryRow) => void;
  onToggleActive: (category: CategoryRow) => void;
  onDelete: (category: CategoryRow) => void;
  toolbarActions?: ReactNode;
}) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const columns = useMemo(() => {
    const cols: DataTableColumn<CategoryRow>[] = [
      {
        id: "name",
        header: "Category",
        cell: (category) => <CategoryRowIdentity category={category} />,
      },
      {
        id: "description",
        header: "Description",
        className: "hidden md:table-cell",
        cell: (category) => <CategoryDescription description={category.description} />,
      },
      {
        id: "items",
        header: itemLabel,
        align: "right",
        cell: (category) => <CategoryItemCount count={category.product_count ?? 0} />,
      },
      {
        id: "subs",
        header: "Subs",
        align: "right",
        className: "hidden lg:table-cell",
        cell: (category) => (
          <span className="tabular-nums text-zinc-600 dark:text-zinc-300">{category.sub_categories?.length ?? 0}</span>
        ),
      },
      {
        id: "status",
        header: "Status",
        cell: (category) => <CategoryStatusBadge active={category.is_active !== false} />,
      },
      {
        id: "updated",
        header: "Created",
        className: "hidden xl:table-cell",
        cell: (category) =>
          category.created_at ? (
            <span className="whitespace-nowrap text-sm text-zinc-600 dark:text-zinc-300">
              {formatDateTime(category.created_at)}
            </span>
          ) : (
            <span className="text-zinc-400">—</span>
          ),
      },
      {
        id: "actions",
        header: "",
        align: "right",
        cell: (category) => (
          <CategoryActionsMenu
            category={category}
            actions={categoryRowActions({
              category,
              busy,
              online,
              canWrite,
              onEdit,
              onAddSub,
              onToggleActive,
              onDelete,
            })}
          />
        ),
      },
    ];
    return cols;
  }, [busy, canWrite, itemLabel, onAddSub, onDelete, onEdit, onToggleActive, online]);

  return (
    <DataTable
      aria-label="Categories"
      variant="flush"
      className="min-w-0 overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
      minWidth="48rem"
      columns={columns}
      data={[...rows]}
      getRowId={(category) => category.id}
      toolbar={{
        search: {
          value: query,
          label: "Search categories",
          placeholder: "Search categories...",
          onChange: onQuery,
        },
        filters,
        actions: toolbarActions,
        onFiltersCommit: () => setPage(1),
      }}
      emptyState={{
        icon: Search,
        title: query.trim() ? "No categories match this search." : "No categories yet",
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
