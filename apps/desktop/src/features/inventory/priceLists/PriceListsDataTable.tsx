import { Tags } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { DataTable, type DataTableColumn, type TableFilter } from "../../../components/DataTable";
import type { PriceListRow } from "../api";
import { PriceListActionsMenu, priceListRowActions } from "./PriceListActionsMenu";
import { PriceListAvailabilitySwitch } from "./PriceListAvailabilitySwitch";
import {
  PriceListEligibilityCell,
  PriceListNameCell,
  PriceListTypeBadge,
  PriceListValidityCell,
} from "./PriceListRow";
import { PriceListStatusBadge } from "./PriceListStatusBadge";

export function PriceListsDataTable({
  rows,
  query,
  onQuery,
  onSearchCommit,
  filters,
  canManage,
  online,
  busy,
  selected,
  onToggleSelected,
  onToggleAll,
  onView,
  onEdit,
  onDuplicate,
  onToggleActive,
  onDelete,
  onAvailabilityChange,
  toolbarActions,
}: {
  rows: readonly PriceListRow[];
  query: string;
  onQuery: (value: string) => void;
  onSearchCommit?: (value: string) => void;
  filters: TableFilter[];
  canManage: boolean;
  online: boolean;
  busy: boolean;
  selected: ReadonlySet<string>;
  onToggleSelected: (id: string) => void;
  onToggleAll: (ids: string[], select: boolean) => void;
  onView: (row: PriceListRow) => void;
  onEdit: (row: PriceListRow) => void;
  onDuplicate: (row: PriceListRow) => void;
  onToggleActive: (row: PriceListRow) => void;
  onDelete: (row: PriceListRow) => void;
  onAvailabilityChange: (row: PriceListRow, active: boolean) => void;
  toolbarActions?: ReactNode;
}) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const allIds = rows.map((row) => row.id);
  const allSelected = allIds.length > 0 && allIds.every((id) => selected.has(id));

  const columns = useMemo(() => {
    const cols: DataTableColumn<PriceListRow>[] = [
      {
        id: "select",
        header: (
          <input
            type="checkbox"
            aria-label="Select all visible price lists"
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
            checked={selected.has(row.id)}
            onChange={() => onToggleSelected(row.id)}
            className="h-4 w-4 rounded border-zinc-300"
          />
        ),
      },
      {
        id: "name",
        header: "Price List Name",
        cell: (row) => (
          <button type="button" className="min-w-0 text-left" onClick={() => onView(row)}>
            <PriceListNameCell row={row} />
          </button>
        ),
        sortValue: (row) => row.name.toLowerCase(),
      },
      {
        id: "type",
        header: "Type",
        cell: (row) => <PriceListTypeBadge row={row} />,
        sortValue: (row) => String(row.scope),
      },
      {
        id: "validity",
        header: "Validity Period",
        cell: (row) => <PriceListValidityCell row={row} />,
        sortValue: (row) => row.valid_from ?? "",
      },
      {
        id: "eligibility",
        header: "Customers / Group",
        cell: (row) => <PriceListEligibilityCell row={row} />,
        sortValue: (row) => row.scope_name ?? row.scope,
      },
      {
        id: "items",
        header: "Items",
        align: "right",
        cell: (row) => <span className="tabular-nums">{row.items ?? 0}</span>,
        sortValue: (row) => row.items ?? 0,
      },
      {
        id: "status",
        header: "Status",
        cell: (row) => <PriceListStatusBadge row={row} />,
        sortValue: (row) => String(row.status ?? ""),
      },
      {
        id: "availability",
        header: "Availability",
        cell: (row) => (
          <div className="inline-flex h-11 items-center">
            <PriceListAvailabilitySwitch
              checked={row.is_active}
              disabled={!canManage || !online || busy}
              label={row.is_active ? `Deactivate ${row.name}` : `Activate ${row.name}`}
              onChange={(next) => onAvailabilityChange(row, next)}
            />
          </div>
        ),
      },
      {
        id: "actions",
        header: "",
        className: "w-12",
        cell: (row) => (
          <PriceListActionsMenu
            row={row}
            actions={priceListRowActions({
              row,
              canManage,
              online,
              busy,
              onView,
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
  }, [
    allIds,
    allSelected,
    busy,
    canManage,
    onAvailabilityChange,
    onDelete,
    onDuplicate,
    onEdit,
    onToggleActive,
    onToggleAll,
    onToggleSelected,
    onView,
    online,
    selected,
  ]);

  return (
    <DataTable
      aria-label="Price lists"
      variant="flush"
      className="min-w-0 overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
      minWidth="60rem"
      columns={columns}
      data={[...rows]}
      getRowId={(row) => row.id}
      toolbar={{
        search: {
          value: query,
          onChange: onQuery,
          onSubmit: onSearchCommit,
          placeholder: "Search price list by name...",
          label: "Search price lists",
        },
        filters,
        actions: toolbarActions,
        onFiltersCommit: () => setPage(1),
      }}
      emptyState={{
        icon: Tags,
        title: "No price lists yet",
        description: "Create a list for customer, group, branch or business-wide pricing.",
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
