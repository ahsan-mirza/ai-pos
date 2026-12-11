import { formatMoney, type OpenInvoice } from "@ai-pos/shared-types";
import { ArrowLeftRight, Banknote, CreditCard, QrCode, type LucideIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { amountToCents, centsToAmount, settlementCap, type SettlementDraft, type SettlementMethod } from "./balanceSettlement";

const methods: { value: SettlementMethod; label: string; icon: LucideIcon }[] = [
  { value: "cash", label: "Cash", icon: Banknote },
  { value: "card", label: "Card", icon: CreditCard },
  { value: "transfer", label: "Transfer", icon: ArrowLeftRight },
  { value: "qr", label: "QR", icon: QrCode },
];

interface ClearBalanceModalProps {
  customerName: string;
  currency: string;
  outstandingCents: number;
  invoices: OpenInvoice[];
  busy?: boolean;
  error?: string | null;
  onClose: () => void;
  onSubmit: (draft: SettlementDraft) => void;
}

export function ClearBalanceModal({
  customerName,
  currency,
  outstandingCents,
  invoices,
  busy = false,
  error = null,
  onClose,
  onSubmit,
}: ClearBalanceModalProps) {
  const [mode, setMode] = useState<"full" | "partial">("full");
  const [partial, setPartial] = useState("");
  const [method, setMethod] = useState<SettlementMethod>("cash");
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [printReceipt, setPrintReceipt] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const cap = useMemo(
    () => settlementCap(outstandingCents, invoices, mode === "partial" ? selected : []),
    [invoices, mode, outstandingCents, selected],
  );
  const amount = mode === "full" ? (outstandingCents > 0 ? outstandingCents : null) : amountToCents(partial);
  const shown = localError ?? error;

  const toggle = (saleId: string) => {
    setSelected((current) => (current.includes(saleId) ? current.filter((id) => id !== saleId) : [...current, saleId]));
  };

  const submit = () => {
    if (amount === null) {
      setLocalError("Enter the amount received.");
      return;
    }
    if (amount > cap) {
      setLocalError("Amount is more than the open balance.");
      return;
    }
    setLocalError(null);
    onSubmit({
      mode,
      amountCents: amount,
      method,
      reference: reference.trim(),
      note: note.trim(),
      invoiceIds: mode === "partial" ? selected : [],
      printReceipt,
    });
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#1A191D]/60 p-4" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && !busy && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="Clear balance" className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl bg-white text-zinc-900 shadow-xl dark:bg-zinc-950 dark:text-zinc-100">
        <div className="border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
          <h2 className="text-lg font-semibold">Clear balance</h2>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            {customerName} owes {formatMoney(outstandingCents, currency)}
          </p>
        </div>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
          <div role="group" aria-label="Settlement amount" className="grid grid-cols-2 gap-2">
            <button type="button" aria-pressed={mode === "full"} onClick={() => setMode("full")} className={modeButton(mode === "full")}>
              Full balance
            </button>
            <button type="button" aria-pressed={mode === "partial"} onClick={() => setMode("partial")} className={modeButton(mode === "partial")}>
              Partial balance
            </button>
          </div>
          <label className="block text-sm">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-zinc-500">Amount ({currency})</span>
            <input
              className="box-border h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 py-0 text-lg font-semibold tabular-nums dark:border-zinc-700 dark:bg-zinc-900"
              inputMode="decimal"
              aria-label={`Amount received (${currency})`}
              readOnly={mode === "full"}
              value={mode === "full" ? centsToAmount(outstandingCents) : partial}
              placeholder="0.00"
              onChange={(event) => setPartial(event.target.value)}
            />
          </label>
          <div role="group" aria-label="Payment method" className="grid grid-cols-4 gap-2">
            {methods.map((item) => (
              <button key={item.value} type="button" aria-pressed={method === item.value} onClick={() => setMethod(item.value)} className={modeButton(method === item.value)}>
                <item.icon size={15} aria-hidden="true" />
                {item.label}
              </button>
            ))}
          </div>
          {mode === "partial" && invoices.length > 0 ? (
            <fieldset className="space-y-1">
              <legend className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Apply to invoices</legend>
              <ul className="max-h-36 divide-y divide-zinc-100 overflow-auto rounded-xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
                {invoices.map((invoice) => (
                  <li key={invoice.sale_id}>
                    <label className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                      <span className="flex min-w-0 items-center gap-2">
                        <input type="checkbox" checked={selected.includes(invoice.sale_id)} onChange={() => toggle(invoice.sale_id)} />
                        <span className="truncate font-mono text-xs">{invoice.invoice}</span>
                      </span>
                      <span className="tabular-nums">{formatMoney(invoice.due_balance_cents, currency)}</span>
                    </label>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-zinc-500">Leave them unselected to apply the payment to the oldest invoice first.</p>
            </fieldset>
          ) : null}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-zinc-500">Reference</span>
              <input className="box-border h-11 w-full rounded-xl py-0 border border-zinc-200 bg-white px-3 text-sm dark:border-zinc-700 dark:bg-zinc-900" value={reference} maxLength={120} onChange={(event) => setReference(event.target.value)} />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-zinc-500">Note</span>
              <input className="box-border h-11 w-full rounded-xl py-0 border border-zinc-200 bg-white px-3 text-sm dark:border-zinc-700 dark:bg-zinc-900" value={note} maxLength={255} onChange={(event) => setNote(event.target.value)} />
            </label>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={printReceipt} onChange={(event) => setPrintReceipt(event.target.checked)} />
            Print settlement receipt
          </label>
          {shown ? <p className="text-sm text-red-700 dark:text-red-300">{shown}</p> : null}
        </div>
        <div className="flex justify-end gap-2 border-t border-zinc-200 px-5 py-4 dark:border-zinc-800">
          <button type="button" onClick={onClose} disabled={busy} className="box-border inline-flex h-11 items-center rounded-full border border-zinc-200 px-4 text-sm font-semibold dark:border-zinc-700">
            Cancel
          </button>
          <button type="button" onClick={submit} disabled={busy || outstandingCents <= 0} className="box-border inline-flex h-11 items-center rounded-full bg-zinc-900 px-4 text-sm font-semibold text-white disabled:opacity-40 dark:bg-zinc-100 dark:text-zinc-900">
            {busy ? "Recording…" : `Settle ${amount !== null ? formatMoney(amount, currency) : "balance"}`}
          </button>
        </div>
      </div>
    </div>
  );
}

function modeButton(active: boolean): string {
  return `inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-full border text-sm font-semibold ${
    active
      ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
      : "border-zinc-200 bg-white text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
  }`;
}
