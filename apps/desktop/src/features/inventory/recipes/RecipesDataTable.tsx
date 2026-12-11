import { Search } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { DataTable, type DataTableColumn, type TableFilter } from "../../../components/DataTable";
import type { RecipeDetail } from "../api";
import { RecipeActionsMenu, recipeRowActions } from "./RecipeActionsMenu";
import {
  RecipeCostCell,
  RecipeIngredientCount,
  RecipeRowIdentity,
  RecipeUpdatedCell,
  RecipeYieldCell,
} from "./RecipeRow";

export function RecipesDataTable({
  rows,
  currency,
  searchPlaceholder,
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
  rows: readonly RecipeDetail[];
  currency: string;
  searchPlaceholder: string;
  query: string;
  onQuery: (value: string) => void;
  filters: TableFilter[];
  canWrite: boolean;
  online: boolean;
  busy: boolean;
  onEdit: (recipe: RecipeDetail) => void;
  onDelete: (recipe: RecipeDetail) => void;
  toolbarActions?: ReactNode;
}) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const columns = useMemo(() => {
    const cols: DataTableColumn<RecipeDetail>[] = [
      {
        id: "recipe",
        header: "Recipe",
        cell: (recipe) => <RecipeRowIdentity recipe={recipe} />,
      },
      {
        id: "yield",
        header: "Yield",
        cell: (recipe) => <RecipeYieldCell recipe={recipe} />,
      },
      {
        id: "ingredients",
        header: "Ingredients",
        cell: (recipe) => <RecipeIngredientCount recipe={recipe} />,
      },
      {
        id: "batch",
        header: "Food cost",
        align: "right",
        className: "hidden md:table-cell",
        cell: (recipe) => (
          <RecipeCostCell cents={recipe.batch_cost_cents} currency={currency} estimated={recipe.cost_estimated} />
        ),
      },
      {
        id: "unit",
        header: "Cost / serving",
        align: "right",
        cell: (recipe) => (
          <RecipeCostCell cents={recipe.unit_cost_cents} currency={currency} estimated={recipe.cost_estimated} />
        ),
      },
      {
        id: "updated",
        header: "Last updated",
        className: "hidden xl:table-cell",
        cell: (recipe) => <RecipeUpdatedCell updatedAt={recipe.updated_at} />,
      },
      {
        id: "actions",
        header: "",
        align: "right",
        cell: (recipe) => (
          <RecipeActionsMenu
            recipe={recipe}
            actions={recipeRowActions({
              recipe,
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
  }, [busy, canWrite, currency, onDelete, onEdit, online]);

  return (
    <DataTable
      aria-label="Recipes"
      variant="flush"
      className="min-w-0 overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
      minWidth="48rem"
      columns={columns}
      data={[...rows]}
      getRowId={(recipe) => recipe.product_id}
      toolbar={{
        search: {
          value: query,
          label: "Search recipes",
          placeholder: searchPlaceholder,
          onChange: onQuery,
        },
        filters,
        actions: toolbarActions,
        onFiltersCommit: () => setPage(1),
      }}
      emptyState={{
        icon: Search,
        title: query.trim() ? "No recipes match this search." : "No recipes yet",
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
