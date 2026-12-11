import { PackageOpen } from "lucide-react";

export function InventoryEmptyState({
  title = "No ingredients match",
  description = "Try another search or clear filters. Stock figures come from the live ledger for this branch.",
}: {
  title?: string;
  description?: string;
}) {
  return (
    <div
      data-inventory-empty="true"
      className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center"
    >
      <PackageOpen className="h-10 w-10 text-zinc-300 dark:text-zinc-600" aria-hidden="true" />
      <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-100">{title}</p>
      <p className="max-w-md text-sm text-zinc-500 dark:text-zinc-400">{description}</p>
    </div>
  );
}
