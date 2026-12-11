import { Plus, Wallet } from "lucide-react";
import { PrimaryButton, QuietButton } from "../inventory/ui";

export function ExpensesPageHeader({
  canRecord,
  online,
  onPettyCash,
  onRecord,
}: {
  canRecord: boolean;
  online: boolean;
  onPettyCash: () => void;
  onRecord: () => void;
}) {
  return (
    <div className="flex min-w-0 flex-wrap items-start justify-between gap-4" data-expenses="header">
      <div className="min-w-0">
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Wallet className="h-5 w-5" aria-hidden="true" />
          </span>
          Expenses
        </h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Record and manage business expenses, track VAT, and handle petty cash.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <QuietButton onClick={onPettyCash} disabled={!online}>
          <span className="inline-flex items-center gap-2">
            <Wallet size={16} aria-hidden="true" />
            Petty Cash
          </span>
        </QuietButton>
        {canRecord ? (
          <PrimaryButton onClick={onRecord}>
            <span className="inline-flex items-center gap-2">
              <Plus size={16} aria-hidden="true" />
              Record Expense
            </span>
          </PrimaryButton>
        ) : null}
      </div>
    </div>
  );
}
