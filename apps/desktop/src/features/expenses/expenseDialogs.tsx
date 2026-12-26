import { formatMoney, type Expense, type ExpenseBill } from "@ai-pos/shared-types";
import { useEffect, useState, type ReactNode } from "react";
import { Banner, Field, PrimaryButton, QuietButton, control } from "../inventory/ui";
import { RetailRequestError, retailCall } from "../../lib/retailClient";
import { isSignedInRequired, retailProblem } from "../../lib/retailProblem";
import { inTauri } from "../../lib/tauri";
import { centsFromMoney, type ExpenseField } from "./expenseForm";
import { paidFromLabels } from "./expenseMetrics";

export { ExpenseFormModal } from "./recordExpense";

function problem(caught: unknown, fallback: string): string {
  if (caught instanceof RetailRequestError && caught.offline) return "Expenses need a live connection.";
  return retailProblem(caught, fallback);
}

function focusField(field: ExpenseField) {
  const node = document.getElementById(`expense-${field}`);
  node?.scrollIntoView({ block: "center" });
  if (node instanceof HTMLElement) node.focus();
}

export function PettyCashTransactionModal({
  mode,
  storeId,
  currency,
  balance,
  onClose,
  onSaved,
}: {
  mode: "topup" | "count";
  storeId: string;
  currency: string;
  balance: number;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [amount, setAmount] = useState("");
  const [source, setSource] = useState<"till" | "bank">("bank");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const counted = centsFromMoney(amount);
  const difference = counted === null ? null : counted - balance;
  const save = async () => {
    if (counted === null || (mode === "topup" && counted < 1)) {
      setError(mode === "topup" ? "Enter an expense amount greater than zero." : "Enter the cash you counted.");
      focusField("total");
      return;
    }
    if (mode === "count" && note.trim().length < 3) {
      setError("Say why the count differs.");
      focusField("note");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (mode === "topup") {
        await retailCall("POST", "/api/v1/expenses/petty-cash/top-up", { store_id: storeId, amount_cents: counted, source, note: note.trim() });
        onSaved(`Petty cash topped up by ${formatMoney(counted, currency)}.`);
      } else {
        await retailCall("POST", "/api/v1/expenses/petty-cash/count", { store_id: storeId, counted_cents: counted, note: note.trim() });
        onSaved(`Petty cash set to the counted ${formatMoney(counted, currency)}.`);
      }
    } catch (caught) {
      if (inTauri() && ((caught instanceof RetailRequestError && caught.offline) || isSignedInRequired(caught))) {
        onSaved("Saved on this register. Petty cash updates when the server accepts it.");
        return;
      }
      setError(problem(caught, "Could not update petty cash."));
    } finally {
      setBusy(false);
    }
  };
  return (
    <ExpenseDialogShell title={mode === "topup" ? "Top up petty cash" : "Count petty cash"} subtitle={`The book says ${formatMoney(balance, currency)}.`} onClose={onClose}>
      <Field label={mode === "topup" ? "Amount added" : "Cash counted"} required error={error && counted === null ? error : undefined}>
        <input id="expense-total" className={`${control} tabular-nums`} inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} />
      </Field>
      {mode === "count" && difference !== null ? (
        <p className="text-sm">Expected {formatMoney(balance, currency)}. Difference {formatMoney(difference, currency)}. Saving posts that difference on the petty cash book.</p>
      ) : null}
      {mode === "topup" ? (
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Taken from</legend>
          <div className="flex gap-2">
            {(["bank", "till"] as const).map((value) => (
              <button key={value} type="button" aria-pressed={source === value} className={`h-11 rounded-full px-4 text-sm font-semibold ${source === value ? "bg-zinc-900 text-white" : "ring-1 ring-zinc-300"}`} onClick={() => setSource(value)}>
                {value === "bank" ? "Bank" : "Till"}
              </button>
            ))}
          </div>
        </fieldset>
      ) : null}
      <Field label={mode === "count" ? "Why it differs" : "Note (optional)"} required={mode === "count"} error={mode === "count" && error && note.trim().length < 3 ? error : undefined}>
        <input id="expense-note" className={control} maxLength={255} value={note} onChange={(event) => setNote(event.target.value)} />
      </Field>
      {error && counted !== null && (mode !== "count" || note.trim().length >= 3) ? <Banner tone="error">{error}</Banner> : null}
      <div className="flex justify-end gap-2">
        <QuietButton onClick={onClose}>Cancel</QuietButton>
        <PrimaryButton disabled={busy} onClick={() => void save()}>{mode === "topup" ? "Top up" : "Save count"}</PrimaryButton>
      </div>
    </ExpenseDialogShell>
  );
}

export function ExpenseVoidDialog({ expense, onClose, onSaved }: { expense: Expense; onClose: () => void; onSaved: () => void }) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    if (reason.trim().length < 3) {
      setError("Give a reason.");
      focusField("note");
      return;
    }
    try {
      await retailCall("POST", `/api/v1/expenses/${expense.id}/void`, { reason: reason.trim() });
      onSaved();
    } catch (caught) {
      if (inTauri() && ((caught instanceof RetailRequestError && caught.offline) || isSignedInRequired(caught))) {
        onSaved();
        return;
      }
      setError(problem(caught, "Could not void the expense."));
    }
  };
  return (
    <ExpenseDialogShell title={`Void ${expense.number}?`} subtitle={expense.paid_from === "PETTY_CASH" ? "The money goes back into petty cash." : "It drops out of the VAT return."} onClose={onClose}>
      <Field label="Reason" required error={error ?? undefined}>
        <input id="expense-note" className={control} maxLength={255} value={reason} onChange={(event) => setReason(event.target.value)} />
      </Field>
      <div className="flex justify-end gap-2">
        <QuietButton onClick={onClose}>Back</QuietButton>
        <PrimaryButton onClick={() => void save()}>Void expense</PrimaryButton>
      </div>
    </ExpenseDialogShell>
  );
}

export function ExpenseDetailsDrawer({ expense, currency, onClose }: { expense: Expense; currency: string; onClose: () => void }) {
  const [billImage, setBillImage] = useState<string | null>(null);
  const [billError, setBillError] = useState<string | null>(null);
  useEffect(() => {
    if (!expense.has_bill) return;
    void retailCall<ExpenseBill>("GET", `/api/v1/expenses/${expense.id}/bill`)
      .then((row) => setBillImage(`data:${row.content_type};base64,${row.data_base64}`))
      .catch((caught: unknown) => setBillError(problem(caught, "The bill could not be opened.")));
  }, [expense.has_bill, expense.id]);
  return (
    <ExpenseDialogShell title={expense.number} subtitle={`${expense.spent_on} · ${expense.category_name || expense.category}`} onClose={onClose}>
      <p className="text-sm">{expense.description}</p>
      <p className="text-sm text-zinc-500">
        {expense.supplier_name || "No supplier"}
        {expense.payee && expense.payee !== expense.supplier_name ? ` · Paid to ${expense.payee}` : ""}
        {" · "}
        {paidFromLabels[expense.paid_from]}
        {" · "}
        {formatMoney(expense.total_cents, currency)}
        {" · VAT "}
        {formatMoney(expense.tax_cents, currency)}
      </p>
      {billError ? <Banner tone="error">{billError}</Banner> : null}
      {billImage ? <img src={billImage} alt="Bill" className="max-h-80 w-full rounded-xl object-contain" /> : null}
      <div className="flex justify-end"><QuietButton onClick={onClose}>Close</QuietButton></div>
    </ExpenseDialogShell>
  );
}

function ExpenseDialogShell({ title, subtitle, onClose, children }: { title: string; subtitle: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#1A191D]/60 p-4" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl bg-white shadow-xl dark:bg-zinc-950">
        <div className="border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
          <h2 className="text-xl font-semibold">{title}</h2>
          <p className="mt-1 text-sm text-zinc-500">{subtitle}</p>
        </div>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}

