import { FileText, Layers, Paperclip, UserRound } from "lucide-react";
import { SUPPLIER_TABS, type SupplierModalTab } from "./supplierDraft";

const ICONS = {
  general: UserRound,
  commercial: Layers,
  tax: FileText,
  notes: Paperclip,
} as const;

export function SupplierModalTabs({
  value,
  onChange,
}: {
  value: SupplierModalTab;
  onChange: (tab: SupplierModalTab) => void;
}) {
  return (
    <div
      role="tablist"
      aria-label="Supplier sections"
      className="flex gap-1 overflow-x-auto border-b border-zinc-100 dark:border-zinc-800"
      data-supplier-modal="tabs"
    >
      {SUPPLIER_TABS.map((tab) => {
        const Icon = ICONS[tab.id];
        const active = value === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={`box-border inline-flex h-11 shrink-0 items-center gap-1.5 border-b-2 px-3 text-sm font-semibold transition-colors ${
              active
                ? "border-primary text-primary"
                : "border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
            }`}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
