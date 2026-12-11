import type { ModifierGroup } from "@ai-pos/shared-types";
import { Search } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { DataTable, type DataTableColumn, type TableFilter } from "../../../components/DataTable";
import { ModifierActionsMenu, modifierRowActions } from "./ModifierActionsMenu";
import { ModifierItemCount, ModifierOptionCount, ModifierRowIdentity } from "./ModifierRow";
import { ModifierStatusBadge } from "./ModifierStatusBadge";
import { ModifierTypeBadge } from "./ModifierTypeBadge";
import { modifierKind } from "./modifierMetrics";

export function ModifiersDataTable({
  rows,
  itemLabel,
  searchPlaceholder,
  query,
  onQuery,
  filters,
  canWrite,
  online,
  busy,
  onEdit,
  onDuplicate,
  onToggleActive,
  onDelete,
  toolbarActions,
}: {
  rows: readonly ModifierGroup[];
  itemLabel: string;
  searchPlaceholder: string;
  query: string;
  onQuery: (value: string) => void;
  filters: TableFilter[];
  canWrite: boolean;
  online: boolean;
  busy: boolean;
  onEdit: (group: ModifierGroup) => void;
  onDuplicate: (group: ModifierGroup) => void;
  onToggleActive: (group: ModifierGroup) => void;
  onDelete: (group: ModifierGroup) => void;
  toolbarActions?: ReactNode;
}) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const columns = useMemo(() => {
    const cols: DataTableColumn<ModifierGroup>[] = [
      {
        id: "modifier",
        header: "Modifier",
        cell: (group) => <ModifierRowIdentity group={group} />,
      },
      {
        id: "type",
        header: "Type",
        cell: (group) => <ModifierTypeBadge kind={modifierKind(group)} />,
      },
      {
        id: "options",
        header: "Options",
        cell: (group) => <ModifierOptionCount group={group} />,
      },
      {
        id: "items",
        header: itemLabel,
        align: "right",
        cell: (group) => <ModifierItemCount group={group} />,
      },
      {
        id: "status",
        header: "Status",
        cell: (group) => <ModifierStatusBadge active={group.is_active} />,
      },
      {
        id: "actions",
        header: "",
        align: "right",
        cell: (group) => (
          <ModifierActionsMenu
            group={group}
            actions={modifierRowActions({
              group,
              busy,
              online,
              canWrite,
              onEdit,
              onDuplicate,
              onToggleActive,
              onDelete,
            })}
          />
        ),
      },
    ];
    return cols;
  }, [busy, canWrite, itemLabel, onDelete, onDuplicate, onEdit, onToggleActive, online]);

  return (
    <DataTable
      aria-label="Modifiers"
      variant="flush"
      className="min-w-0 overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
      minWidth="48rem"
      columns={columns}
      data={[...rows]}
      getRowId={(group) => group.id}
      toolbar={{
        search: {
          value: query,
          label: "Search modifiers",
          placeholder: searchPlaceholder,
          onChange: onQuery,
        },
        filters,
        actions: toolbarActions,
        onFiltersCommit: () => setPage(1),
      }}
      emptyState={{
        icon: Search,
        title: query.trim() ? "No modifiers match this search." : "No modifiers yet",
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
