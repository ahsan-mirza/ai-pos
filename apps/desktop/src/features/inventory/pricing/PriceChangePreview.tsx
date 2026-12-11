import { PriceDisplay } from "./PriceDisplay";

export interface PricePreviewLine {
  id: string;
  name: string;
  beforeCents: number;
  afterCents: number | null;
  detail?: string;
}

export function PriceChangePreview({
  lines,
  currency,
  invalidCount = 0,
}: {
  lines: readonly PricePreviewLine[];
  currency: string;
  invalidCount?: number;
}) {
  return (
    <div className="space-y-3">
      <p className="text-sm text-zinc-600 dark:text-zinc-300">
        {lines.length} item{lines.length === 1 ? "" : "s"} will change
        {invalidCount > 0 ? ` · ${invalidCount} skipped as invalid` : ""}.
      </p>
      <ul className="max-h-[16rem] space-y-2 overflow-y-auto">
        {lines.slice(0, 40).map((line) => (
          <li
            key={line.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-200 px-3 py-2 text-sm dark:border-zinc-700"
          >
            <span className="min-w-0">
              <span className="block truncate font-medium">{line.name}</span>
              {line.detail ? <span className="block text-xs text-zinc-500">{line.detail}</span> : null}
            </span>
            <span className="inline-flex items-center gap-2 tabular-nums">
              <PriceDisplay cents={line.beforeCents} currency={currency} className="text-zinc-500 line-through" />
              <span aria-hidden="true">→</span>
              <PriceDisplay cents={line.afterCents} currency={currency} className="font-semibold" />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
