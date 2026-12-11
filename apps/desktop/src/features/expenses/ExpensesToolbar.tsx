import type { ExpenseSupplier } from "@ai-pos/shared-types";
import { RefreshCw } from "lucide-react";
import type { ReactNode } from "react";
import { QuietButton, control } from "../inventory/ui";

/** Extra toolbar controls beside DataTable search/filters (supplier, dates, refresh). */
export function ExpensesToolbar({
  supplierId,
  onSupplier,
  suppliers,
  from,
  to,
  onFrom,
  onTo,
  onRefresh,
  leading,
}: {
  query?: string;
  onQuery?: (value: string) => void;
  supplierId: string;
  onSupplier: (value: string) => void;
  suppliers: readonly ExpenseSupplier[];
  from: string;
  to: string;
  onFrom: (value: string) => void;
  onTo: (value: string) => void;
  onFilters?: () => void;
  onRefresh: () => void;
  filterActive?: boolean;
  leading?: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-wrap items-end gap-2" data-expenses="toolbar">
      {leading}
      <label className="text-sm">
        <span className="mb-1 block text-xs font-medium text-zinc-500">Supplier</span>
        <select className={`${control} w-44`} value={supplierId} onChange={(event) => onSupplier(event.target.value)}>
          <option value="">All suppliers</option>
          {suppliers.map((row) => (
            <option key={row.id} value={row.id}>
              {row.name}
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm">
        <span className="mb-1 block text-xs font-medium text-zinc-500">From</span>
        <input className={`${control} w-40`} type="date" value={from} onChange={(event) => onFrom(event.target.value)} />
      </label>
      <label className="text-sm">
        <span className="mb-1 block text-xs font-medium text-zinc-500">To</span>
        <input className={`${control} w-40`} type="date" value={to} onChange={(event) => onTo(event.target.value)} />
      </label>
      <QuietButton onClick={onRefresh}>
        <span className="inline-flex items-center gap-1.5">
          <RefreshCw size={14} aria-hidden="true" />
          Refresh
        </span>
      </QuietButton>
    </div>
  );
}
