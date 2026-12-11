import { Search } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { DataTable, type DataTableColumn, type TableFilter } from "../../../components/DataTable";
import type { UnitRow } from "../api";
import { UnitActionsMenu, unitRowActions } from "./UnitActionsMenu";
import { UnitCodeCell, UnitConversionCell, UnitProductCount, UnitRowIdentity } from "./UnitRow";
import { UnitStatusBadge } from "./UnitStatusBadge";
import { UnitTypeBadge } from "./UnitTypeBadge";

export function UnitsDataTable({
  rows,
  searchPlaceholder,
  query,
  onQuery,
  filters,
  canWrite,
  online,
  busy,
  onEdit,
  onToggleActive,
  onDelete,
  toolbarActions,
}: {
  rows: readonly UnitRow[];
  searchPlaceholder: string;
  query: string;
  onQuery: (value: string) => void;
  filters: TableFilter[];
  canWrite: boolean;
  online: boolean;
  busy: boolean;
  onEdit: (unit: UnitRow) => void;
  onToggleActive: (unit: UnitRow) => void;
  onDelete: (unit: UnitRow) => void;
  toolbarActions?: ReactNode;
}) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const columns = useMemo(() => {
    const cols: DataTableColumn<UnitRow>[] = [
      {
        id: "unit",
        header: "Unit",
        cell: (unit) => <UnitRowIdentity unit={unit} />,
      },
      {
        id: "code",
        header: "Code",
        cell: (unit) => <UnitCodeCell code={unit.code} />,
      },
      {
        id: "type",
        header: "Type",
        className: "hidden md:table-cell",
        cell: (unit) => <UnitTypeBadge factor={unit.factor} />,
      },
      {
        id: "conversion",
        header: "Conversion (base)",
        className: "hidden lg:table-cell",
        cell: (unit) => <UnitConversionCell unit={unit} />,
      },
      {
        id: "products",
        header: "Used in items",
        align: "right",
        cell: (unit) => <UnitProductCount count={unit.products ?? 0} />,
      },
      {
        id: "status",
        header: "Status",
        cell: (unit) => <UnitStatusBadge active={unit.is_active} system={unit.is_system} />,
      },
      {
        id: "actions",
        header: "",
        align: "right",
        cell: (unit) => (
          <UnitActionsMenu
            unit={unit}
            actions={unitRowActions({
              unit,
              busy,
              online,
              canWrite,
              onEdit,
              onToggleActive,
              onDelete,
            })}
          />
        ),
      },
    ];
    return cols;
  }, [busy, canWrite, onDelete, onEdit, onToggleActive, online]);

  return (
    <DataTable
      aria-label="Units"
      variant="flush"
      className="min-w-0 overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
      minWidth="48rem"
      columns={columns}
      data={[...rows]}
      getRowId={(unit) => unit.id ?? unit.code}
      toolbar={{
        search: {
          value: query,
          label: "Search units",
          placeholder: searchPlaceholder,
          onChange: onQuery,
        },
        filters,
        actions: toolbarActions,
        onFiltersCommit: () => setPage(1),
      }}
      emptyState={{
        icon: Search,
        title: query.trim() ? "No units match this search." : "No units yet",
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
