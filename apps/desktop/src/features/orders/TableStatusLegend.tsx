const LEGEND = [
  { label: "Available", tone: "bg-emerald-500" },
  { label: "Occupied", tone: "bg-violet-500" },
  { label: "Bill / attention", tone: "bg-amber-500" },
  { label: "Out of service", tone: "bg-zinc-400" },
] as const;

export function TableStatusLegend() {
  return (
    <ul className="flex flex-wrap items-center gap-3 text-xs text-zinc-500 dark:text-zinc-400" aria-label="Table status legend">
      {LEGEND.map((item) => (
        <li key={item.label} className="inline-flex items-center gap-1.5">
          <span className={`h-2 w-2 rounded-full ${item.tone}`} aria-hidden="true" />
          {item.label}
        </li>
      ))}
    </ul>
  );
}
