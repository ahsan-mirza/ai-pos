import type { VoidWasteTab } from "./voidWasteMetrics";

export function VoidWasteTabs({
  tab,
  counts,
  onChange,
}: {
  tab: VoidWasteTab;
  counts: { all: number; voids: number; waste: number };
  onChange: (tab: VoidWasteTab) => void;
}) {
  const items: { id: VoidWasteTab; label: string; count: number }[] = [
    { id: "all", label: "All Records", count: counts.all },
    { id: "voids", label: "Voids", count: counts.voids },
    { id: "waste", label: "Waste", count: counts.waste },
  ];
  return (
    <div role="tablist" aria-label="Record type" className="flex flex-wrap gap-1 border-b border-zinc-200 dark:border-zinc-800">
      {items.map((item) => {
        const active = tab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            className={`inline-flex h-11 items-center gap-1.5 border-b-2 px-3 text-sm font-semibold transition-colors ${
              active
                ? "border-primary text-primary"
                : "border-transparent text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-100"
            }`}
            onClick={() => onChange(item.id)}
          >
            {item.label}
            <span className={`tabular-nums ${active ? "text-primary" : "text-zinc-400"}`}>({item.count})</span>
          </button>
        );
      })}
    </div>
  );
}
