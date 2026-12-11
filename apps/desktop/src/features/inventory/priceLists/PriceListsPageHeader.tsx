import { ExternalLink, Tags } from "lucide-react";
import { QuietButton } from "../ui";

export function PriceListsPageHeader({
  title = "Price Lists",
  subtitle = "Create and manage price lists for special pricing, customer groups and promotions.",
  branchLabel,
  storeOptions,
  storeId,
  onStoreChange,
  onViewPos,
  canChangeStore = false,
}: {
  title?: string;
  subtitle?: string;
  branchLabel: string;
  storeOptions?: readonly { id: string; name: string }[];
  storeId?: string | null;
  onStoreChange?: (storeId: string) => void;
  onViewPos: () => void;
  canChangeStore?: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-wrap items-start justify-between gap-[var(--pos-space-4)]">
      <div className="min-w-0">
        <h2 className="flex items-center gap-[0.5rem] text-[length:var(--pos-text-2xl)] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
          <Tags className="h-[1.25rem] w-[1.25rem] shrink-0 text-primary" aria-hidden="true" />
          {title}
        </h2>
        <p className="mt-[0.25rem] text-[length:var(--pos-text-base)] text-zinc-500 dark:text-zinc-400">{subtitle}</p>
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-[var(--pos-space-2)]">
        {canChangeStore && storeOptions && storeOptions.length > 0 && onStoreChange ? (
          <label className="min-w-0">
            <span className="sr-only">Branch</span>
            <select
              className="box-border h-[2.75rem] min-w-[11rem] max-w-[16rem] rounded-xl border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-800 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              value={storeId ?? ""}
              onChange={(event) => onStoreChange(event.target.value)}
            >
              {storeOptions.map((store) => (
                <option key={store.id} value={store.id}>
                  {store.name}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <span className="inline-flex h-[2.75rem] items-center rounded-xl border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200">
            {branchLabel}
          </span>
        )}
        <QuietButton onClick={onViewPos}>
          <span className="inline-flex items-center gap-2">
            <ExternalLink size={16} aria-hidden="true" />
            View on POS
          </span>
        </QuietButton>
      </div>
    </div>
  );
}
