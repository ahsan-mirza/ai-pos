import { formatMoney, type SupplierStatement } from "@ai-pos/shared-types";
import { formatDate } from "@ai-pos/ui";
import { Banknote } from "lucide-react";
import { QuietButton } from "../../inventory/ui";

export function SupplierDetailsPanel({
  statement,
  currency,
  busy,
  notice,
  onPay,
  onEdit,
  onClose,
}: {
  statement: SupplierStatement;
  currency: string;
  busy?: boolean;
  notice?: string | null;
  onPay: () => void;
  onEdit?: () => void;
  /** Kept for callers that refresh after modal edits. */
  onSaved?: () => void;
  onClose: () => void;
}) {
  const supplier = statement.supplier;
  const money = (cents: number) => formatMoney(cents, statement.currency || currency);
  const aging = [
    ["Not due", statement.aging.current],
    ["1–30", statement.aging.days_1_30],
    ["31–60", statement.aging.days_31_60],
    ["61–90", statement.aging.days_61_90],
    ["90+", statement.aging.days_90_plus],
  ] as const;
  const contactParts = [
    supplier.contact_name,
    supplier.contact_position,
    supplier.phone,
    supplier.email,
  ].filter(Boolean);
  const contact = contactParts.length > 0 ? contactParts.join(" · ") : "No contact on file";
  const location = [supplier.address, supplier.city, supplier.state, supplier.country].filter(Boolean).join(", ");
  const terms =
    supplier.payment_terms_days === 0 ? "Due on receipt" : `${supplier.payment_terms_days} day credit terms`;

  return (
    <aside
      className="flex max-h-[46vh] w-full min-w-0 flex-col overflow-hidden border-t border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950 lg:max-h-none lg:w-[26rem] lg:border-s lg:border-t-0"
      data-customers="supplier-details-panel"
    >
      <div className="flex items-start justify-between gap-3 border-b border-zinc-100 px-4 pb-3 pt-4 dark:border-zinc-800">
        <div className="min-w-0">
          <h2 className="truncate text-base font-semibold leading-tight text-zinc-900 dark:text-zinc-50">{supplier.name}</h2>
          <p className="mt-0.5 truncate font-mono text-xs text-zinc-500 dark:text-zinc-400">
            {supplier.code}
            {supplier.trn ? ` · TRN ${supplier.trn}` : ""}
          </p>
          <p className="mt-0.5 truncate text-xs text-zinc-500 dark:text-zinc-400">
            Owed {money(supplier.outstanding_cents)} · {supplier.open_bills} open bill
            {supplier.open_bills === 1 ? "" : "s"}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-stretch gap-1.5">
          {onEdit ? (
            <QuietButton disabled={busy} onClick={onEdit}>
              Edit supplier
            </QuietButton>
          ) : null}
          <button
            type="button"
            disabled={busy}
            onClick={onPay}
            className="box-border inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 text-xs font-semibold text-primary disabled:opacity-40"
            title="Record a payment to this supplier"
          >
            <Banknote className="h-3.5 w-3.5" aria-hidden="true" />
            Pay supplier
          </button>
          <QuietButton onClick={onClose}>Close</QuietButton>
        </div>
      </div>

      <div className="mx-4 mt-3 grid grid-cols-5 gap-1.5">
        {aging.map(([label, value], index) => (
          <div
            key={label}
            className={`rounded-xl px-2 py-2 ${index > 0 && value > 0 ? "bg-accent/10" : "bg-zinc-50 dark:bg-zinc-900"}`}
          >
            <p className="text-[10px] text-zinc-500">{label}</p>
            <p className={`text-xs font-semibold tabular-nums ${index > 0 && value > 0 ? "text-accent" : ""}`}>
              {money(value)}
            </p>
          </div>
        ))}
      </div>

      {notice ? (
        <p className="mx-4 mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
          {notice}
        </p>
      ) : null}

      <div className="mt-3 min-h-0 flex-1 space-y-4 overflow-auto px-4 pb-4">
        <section className="space-y-1.5 rounded-xl border border-zinc-200 p-3 text-xs dark:border-zinc-800">
          <h3 className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Profile</h3>
          <p className="text-zinc-700 dark:text-zinc-200">{contact}</p>
          {location ? <p className="text-zinc-500">{location}</p> : null}
          {supplier.category ? <p className="text-zinc-500">Category · {supplier.category}</p> : null}
          <p className="text-zinc-500">{terms}</p>
          {(supplier.credit_limit_cents ?? 0) > 0 ? (
            <p className="text-zinc-500">Credit limit · {money(supplier.credit_limit_cents ?? 0)}</p>
          ) : null}
          {onEdit ? (
            <p className="pt-1 text-[11px] text-zinc-400">Use Edit supplier for the full profile, tax and purchasing fields.</p>
          ) : null}
        </section>

        <section data-customers="supplier-ledger">
          <h3 className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Supplier ledger</h3>
          <ul className="mt-1.5 divide-y divide-zinc-100 rounded-xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
            {statement.rows.map((row, index) => (
              <li
                key={`${row.kind}-${row.reference}-${index}`}
                className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 px-3 py-2.5 text-xs"
              >
                <span className="text-zinc-500">{formatDate(row.on.slice(0, 10))}</span>
                <span className="text-end font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
                  {money(row.balance_cents)}
                </span>
                <span className="truncate font-medium text-zinc-800 dark:text-zinc-200">
                  {row.kind === "BILL" ? `Bill ${row.reference}` : `Payment ${row.reference}`}
                  {row.bill_cents ? ` · billed ${money(row.bill_cents)}` : ""}
                  {row.paid_cents ? ` · paid ${money(row.paid_cents)}` : ""}
                </span>
                <span className="truncate text-end text-zinc-500">{row.note}</span>
              </li>
            ))}
            {statement.rows.length === 0 ? (
              <li className="px-3 py-2.5 text-xs text-zinc-500">No bills or payments yet.</li>
            ) : null}
          </ul>
        </section>

        {statement.open_bills.length > 0 ? (
          <section>
            <h3 className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Open bills</h3>
            <ul className="mt-1.5 divide-y divide-zinc-100 rounded-xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
              {statement.open_bills.map((bill) => (
                <li key={bill.id} className="flex items-center justify-between gap-3 px-3 py-2.5 text-xs">
                  <span className="min-w-0">
                    <span className="block truncate font-mono font-semibold">{bill.number}</span>
                    <span className="block text-zinc-500">Due {formatDate(bill.due_date.slice(0, 10))}</span>
                  </span>
                  <span className="shrink-0 font-semibold tabular-nums">{money(bill.balance_cents)}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </aside>
  );
}
