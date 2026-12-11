import { Boxes, ChevronDown, UtensilsCrossed } from "lucide-react";
import type { ReactNode } from "react";

export function InventoryPageHeader({
  title,
  description,
  branchLabel,
  branchOptions,
  branchId,
  onBranchChange,
  menuAvailability,
}: {
  title: string;
  description: string;
  branchLabel: string;
  branchOptions?: { id: string; label: string }[];
  branchId?: string | null;
  onBranchChange?: (storeId: string | null) => void;
  menuAvailability?: ReactNode;
}) {
  const canPick = Boolean(branchOptions && branchOptions.length > 0 && onBranchChange);
  return (
    <header
      data-inventory-header="true"
      className="flex flex-wrap items-start justify-between gap-3"
    >
      <div className="min-w-0">
        <h2 className="flex items-center gap-2 text-xl font-semibold text-zinc-950 dark:text-white">
          <Boxes className="h-5 w-5 shrink-0 text-primary-500" aria-hidden="true" />
          {title}
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-zinc-500 dark:text-zinc-400">{description}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {canPick ? (
          <label className="relative inline-flex min-h-11 items-center">
            <span className="sr-only">Branch</span>
            <select
              value={branchId ?? ""}
              onChange={(event) => onBranchChange?.(event.target.value || null)}
              className="box-border h-11 appearance-none rounded-xl border border-zinc-200 bg-white pe-9 ps-3 text-sm font-semibold text-zinc-800 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
            >
              {branchOptions!.map((option) => (
                <option key={option.id || "all"} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute end-2.5 h-4 w-4 text-zinc-400" aria-hidden="true" />
          </label>
        ) : (
          <span className="inline-flex h-11 items-center rounded-xl border border-zinc-200 bg-white px-3 text-sm font-semibold text-zinc-800 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100">
            {branchLabel}
          </span>
        )}
        {menuAvailability}
      </div>
    </header>
  );
}

export function MenuAvailabilityButton({
  active,
  onClick,
}: {
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      data-menu-availability="true"
      className={`box-border inline-flex h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/50 ${
        active
          ? "bg-primary-500 text-white shadow-sm shadow-primary-500/25"
          : "border border-zinc-200 bg-white text-zinc-800 hover:border-primary-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
      }`}
    >
      <UtensilsCrossed className="h-4 w-4 shrink-0" aria-hidden="true" />
      Menu availability
    </button>
  );
}
