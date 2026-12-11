import { ChevronRight, Wallet } from "lucide-react";
import { QuietButton } from "../inventory/ui";

export function PettyCashActions({
  online,
  onTopUp,
  onCount,
}: {
  online: boolean;
  onTopUp: () => void;
  onCount: () => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-2" data-expenses="petty-actions">
      <QuietButton onClick={onTopUp} disabled={!online}>
        Top Up Float
      </QuietButton>
      <QuietButton onClick={onCount} disabled={!online}>
        Count Float
      </QuietButton>
    </div>
  );
}

export function PettyCashBook({
  balanceLabel,
  description = "Track top-ups, spending and balance for the petty cash float.",
  online,
  onTopUp,
  onCount,
  onViewBook,
}: {
  balanceLabel: string;
  description?: string;
  online: boolean;
  onTopUp: () => void;
  onCount: () => void;
  onViewBook: () => void;
}) {
  return (
    <article
      className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-700 dark:bg-zinc-900"
      data-expenses="petty-book-card"
    >
      <h3 className="flex items-center gap-2 font-semibold text-zinc-900 dark:text-zinc-50">
        <Wallet className="h-4 w-4 text-primary" aria-hidden="true" />
        Petty Cash Book
      </h3>
      <p className="mt-1 text-sm text-zinc-500">{description}</p>
      <div className="mt-4 flex items-center justify-between rounded-xl bg-primary/10 px-3 py-3 text-sm">
        <span className="font-medium text-zinc-700 dark:text-zinc-200">Current Balance</span>
        <span className="font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">{balanceLabel}</span>
      </div>
      <div className="mt-3">
        <PettyCashActions online={online} onTopUp={onTopUp} onCount={onCount} />
      </div>
      <button
        type="button"
        onClick={onViewBook}
        className="mt-3 inline-flex min-h-11 w-full items-center justify-between rounded-xl px-1 text-sm font-semibold text-primary hover:bg-primary/5"
      >
        View Petty Cash Book
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </article>
  );
}
