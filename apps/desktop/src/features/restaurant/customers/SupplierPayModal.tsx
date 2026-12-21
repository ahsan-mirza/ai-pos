import { formatMoney, type SupplierPaymentMethod } from "@ai-pos/shared-types";
import { ArrowLeftRight, Banknote, CreditCard, FileText, type LucideIcon } from "lucide-react";
import { useState } from "react";

const methods: { value: SupplierPaymentMethod; label: string; icon: LucideIcon }[] = [
  { value: "cash", label: "Cash", icon: Banknote },
  { value: "transfer", label: "Transfer", icon: ArrowLeftRight },
  { value: "card", label: "Card", icon: CreditCard },
  { value: "cheque", label: "Cheque", icon: FileText },
];

export interface SupplierPayDraft {
  amountCents: number;
  method: SupplierPaymentMethod;
  reference: string;
  paidOn: string;
  note: string;
  cheque?: { number: string; bank: string; cheque_date: string };
}

function toCents(value: string): number | null {
  const trimmed = value.trim().replace(/,/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return null;
  return Math.round(Number(trimmed) * 100);
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export function SupplierPayModal({
  supplierName,
  currency,
  outstandingCents,
  busy = false,
  error = null,
  onClose,
  onSubmit,
}: {
  supplierName: string;
  currency: string;
  outstandingCents: number;
  busy?: boolean;
  error?: string | null;
  onClose: () => void;
  onSubmit: (draft: SupplierPayDraft) => void;
}) {
  const [amount, setAmount] = useState(outstandingCents > 0 ? (outstandingCents / 100).toFixed(2) : "");
  const [method, setMethod] = useState<SupplierPaymentMethod>("transfer");
  const [reference, setReference] = useState("");
  const [paidOn, setPaidOn] = useState(today());
  const [note, setNote] = useState("");
  const [chequeNumber, setChequeNumber] = useState("");
  const [bank, setBank] = useState("");
  const [chequeDate, setChequeDate] = useState(today());
  const [localError, setLocalError] = useState<string | null>(null);
  const shown = localError ?? error;

  const submit = () => {
    const cents = toCents(amount);
    if (cents === null || cents < 1) {
      setLocalError("Enter the amount paid.");
      return;
    }
    if (method === "cheque" && (!chequeNumber.trim() || !bank.trim())) {
      setLocalError("Enter the cheque number and bank.");
      return;
    }
    setLocalError(null);
    onSubmit({
      amountCents: cents,
      method,
      reference: reference.trim(),
      paidOn,
      note: note.trim(),
      cheque:
        method === "cheque"
          ? { number: chequeNumber.trim(), bank: bank.trim(), cheque_date: chequeDate }
          : undefined,
    });
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#1A191D]/60 p-4"
      role="presentation"
      onMouseDown={(event) => event.target === event.currentTarget && !busy && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Pay supplier"
        className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl bg-white text-zinc-900 shadow-xl dark:bg-zinc-950 dark:text-zinc-100"
      >
        <div className="border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
          <h2 className="text-lg font-semibold">Pay supplier</h2>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            {supplierName}
            {outstandingCents > 0 ? ` · owed ${formatMoney(outstandingCents, currency)}` : ""}
          </p>
        </div>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
          <p className="rounded-2xl bg-zinc-50 px-4 py-3 text-sm text-zinc-600 dark:bg-zinc-900 dark:text-zinc-300">
            Settles the oldest due bills first. Anything left stays as credit on the supplier ledger.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-zinc-500">Amount ({currency})</span>
              <input
                className="box-border h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-lg font-semibold tabular-nums dark:border-zinc-700 dark:bg-zinc-900"
                inputMode="decimal"
                aria-label={`Amount paid (${currency})`}
                value={amount}
                placeholder="0.00"
                onChange={(event) => setAmount(event.target.value)}
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-zinc-500">Paid on</span>
              <input
                className="box-border h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm dark:border-zinc-700 dark:bg-zinc-900"
                type="date"
                value={paidOn}
                onChange={(event) => setPaidOn(event.target.value)}
              />
            </label>
          </div>
          <div role="group" aria-label="Payment method" className="grid grid-cols-4 gap-2">
            {methods.map((item) => (
              <button
                key={item.value}
                type="button"
                aria-pressed={method === item.value}
                onClick={() => setMethod(item.value)}
                className={methodButton(method === item.value)}
              >
                <item.icon size={15} aria-hidden="true" />
                {item.label}
              </button>
            ))}
          </div>
          {method === "cheque" ? (
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block text-sm sm:col-span-1">
                <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-zinc-500">Cheque number</span>
                <input
                  className="box-border h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm dark:border-zinc-700 dark:bg-zinc-900"
                  maxLength={32}
                  value={chequeNumber}
                  onChange={(event) => setChequeNumber(event.target.value)}
                />
              </label>
              <label className="block text-sm sm:col-span-1">
                <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-zinc-500">Bank</span>
                <input
                  className="box-border h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm dark:border-zinc-700 dark:bg-zinc-900"
                  maxLength={80}
                  value={bank}
                  onChange={(event) => setBank(event.target.value)}
                />
              </label>
              <label className="block text-sm sm:col-span-1">
                <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-zinc-500">Date on cheque</span>
                <input
                  className="box-border h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm dark:border-zinc-700 dark:bg-zinc-900"
                  type="date"
                  value={chequeDate}
                  onChange={(event) => setChequeDate(event.target.value)}
                />
              </label>
            </div>
          ) : (
            <label className="block text-sm">
              <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-zinc-500">Reference (optional)</span>
              <input
                className="box-border h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm dark:border-zinc-700 dark:bg-zinc-900"
                maxLength={64}
                value={reference}
                onChange={(event) => setReference(event.target.value)}
              />
            </label>
          )}
          <label className="block text-sm">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-zinc-500">Note (optional)</span>
            <input
              className="box-border h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm dark:border-zinc-700 dark:bg-zinc-900"
              maxLength={255}
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
          </label>
          {shown ? <p className="text-sm text-red-700 dark:text-red-300">{shown}</p> : null}
        </div>
        <div className="flex flex-row flex-nowrap items-center justify-end gap-2 border-t border-zinc-200 px-5 py-4 dark:border-zinc-800">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="box-border inline-flex h-11 items-center rounded-full border border-zinc-200 px-4 text-sm font-semibold dark:border-zinc-700"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={busy}
            className="box-border inline-flex h-11 items-center rounded-full bg-zinc-900 px-4 text-sm font-semibold text-white disabled:opacity-40 dark:bg-zinc-100 dark:text-zinc-900"
          >
            {busy ? "Recording…" : "Record payment"}
          </button>
        </div>
      </div>
    </div>
  );
}

function methodButton(active: boolean): string {
  return `inline-flex h-11 w-full flex-col items-center justify-center gap-0.5 rounded-full border text-xs font-semibold ${
    active
      ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
      : "border-zinc-200 bg-white text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
  }`;
}
