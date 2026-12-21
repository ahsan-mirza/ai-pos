import { Truck, X } from "lucide-react";

export function SupplierModalHeader({
  titleId,
  subtitleId,
  mode,
  onClose,
}: {
  titleId: string;
  subtitleId: string;
  mode: "create" | "edit";
  onClose: () => void;
}) {
  return (
    <div className="flex items-start gap-3" data-supplier-modal="header">
      <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
        <Truck className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <h2 id={titleId} className="text-lg font-bold leading-6 tracking-tight text-zinc-950 dark:text-white">
          {mode === "edit" ? "Edit Supplier" : "Add Supplier"}
        </h2>
        <p id={subtitleId} className="mt-0.5 text-sm leading-5 text-zinc-500 dark:text-zinc-400">
          Supplier profile, contact, tax, credit, and purchasing settings.
        </p>
      </div>
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="box-border inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-zinc-200 text-zinc-500 transition-colors hover:bg-zinc-50 hover:text-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
      >
        <X className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  );
}
