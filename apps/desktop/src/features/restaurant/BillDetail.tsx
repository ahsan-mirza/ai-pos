import { formatMoney } from "@ai-pos/shared-types";
import { AxizTabs, formatDateTime } from "@ai-pos/ui";
import { Mail, Printer, Share2, UserRound } from "lucide-react";
import { useState } from "react";
import { badgeLabel, canReverse, methodLabel, savedVatLabel, type Bill } from "./billHistory";

const badgeClass: Record<Bill["badge"], string> = {
  paid: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  partial: "bg-amber-50 text-amber-800 ring-amber-200",
  unpaid: "bg-orange-50 text-orange-800 ring-orange-200",
  returned: "bg-amber-50 text-amber-800 ring-amber-200",
  cancelled: "bg-red-50 text-red-700 ring-red-200",
};

export function BillDetail({
  bill,
  canReturn,
  canCustomer,
  onPrint,
  onReprint,
  onEmail,
  onShare,
  onReturn,
  onCancel,
  onCustomer,
}: {
  bill: Bill | null;
  canReturn: boolean;
  canCustomer: boolean;
  onPrint: (bill: Bill) => void;
  onReprint: (bill: Bill) => void;
  onEmail: (bill: Bill) => void;
  onShare: (bill: Bill) => void;
  onReturn: (bill: Bill) => void;
  onCancel: (bill: Bill) => void;
  onCustomer: (bill: Bill) => void;
}) {
  const [tab, setTab] = useState("items");
  if (bill === null) {
    return (
      <aside className="flex min-h-[12rem] min-w-0 items-center justify-center rounded-2xl border border-line bg-white p-6 text-center text-sm text-charcoal/60 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
        Select a bill to see the saved lines, tax, and balance.
      </aside>
    );
  }
  const money = (cents: number) => formatMoney(cents, bill.currency);
  return (
    <aside className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-white dark:border-zinc-800 dark:bg-zinc-900">
      <header className="flex items-start justify-between gap-3 px-4 pt-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate text-lg font-semibold text-charcoal dark:text-zinc-100">{bill.invoice}</h2>
            <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ${badgeClass[bill.badge]}`}>
              {badgeLabel(bill.badge)}
            </span>
            {bill.sync === "pending" ? (
              <span className="inline-flex rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-semibold text-zinc-600">Not synced</span>
            ) : null}
          </div>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-charcoal/70 dark:text-zinc-400">
            <span>{formatDateTime(bill.createdAt)}</span>
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-charcoal/80 dark:text-zinc-300">
            <UserRound size={14} aria-hidden="true" />
            <span>{bill.customer}</span>
            <span className="rounded-md bg-zinc-100 px-1.5 py-0.5 text-xs font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
              {bill.channel}
            </span>
            <span className="text-charcoal/60 dark:text-zinc-500">{bill.cashier}</span>
          </p>
        </div>
      </header>
      <div className="mt-3 min-h-0 flex-1 overflow-y-auto">
        <AxizTabs
          ariaLabel="Invoice details"
          activeTab={tab}
          onChange={setTab}
          tabs={[
            { id: "items", label: `Items (${bill.lines.length})` },
            { id: "payment", label: "Payment" },
            { id: "tax", label: "Tax & Charges" },
            { id: "activity", label: "Activity" },
          ]}
        >
          <div className="px-4 py-3 text-sm">
            {tab === "items" ? <Items bill={bill} money={money} /> : null}
            {tab === "payment" ? <Payments bill={bill} money={money} /> : null}
            {tab === "tax" ? <Tax bill={bill} money={money} /> : null}
            {tab === "activity" ? <Activity bill={bill} /> : null}
          </div>
        </AxizTabs>
      </div>
      <footer className="flex flex-wrap gap-2 border-t border-line px-4 py-3 dark:border-zinc-800">
        <button type="button" className="inline-flex h-10 items-center gap-1.5 rounded-full bg-primary px-3 text-sm font-semibold text-white" onClick={() => onPrint(bill)}>
          <Printer size={15} aria-hidden="true" /> Print Invoice
        </button>
        <button type="button" className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line px-3 text-sm font-semibold" onClick={() => onReprint(bill)}>
          Reprint
        </button>
        <button type="button" className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line px-3 text-sm font-semibold" onClick={() => onEmail(bill)}>
          <Mail size={15} aria-hidden="true" /> Email
        </button>
        <button type="button" className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line px-3 text-sm font-semibold" onClick={() => onShare(bill)}>
          <Share2 size={15} aria-hidden="true" /> Share
        </button>
        {canReturn ? (
          <button type="button" className="inline-flex h-10 items-center rounded-full border border-line px-3 text-sm font-semibold disabled:opacity-40" disabled={!canReverse(bill)} onClick={() => onReturn(bill)}>
            {bill.saleStatus === "partially_refunded" || bill.saleStatus === "partially_returned" ? "Return remaining" : "Return"}
          </button>
        ) : null}
        {canReturn ? (
          <button type="button" className="inline-flex h-10 items-center rounded-full border border-red-200 px-3 text-sm font-semibold text-red-700 disabled:opacity-40" disabled={!canReverse(bill)} onClick={() => onCancel(bill)}>
            Cancel
          </button>
        ) : null}
        {canCustomer && bill.customerId ? (
          <button type="button" className="inline-flex h-10 items-center rounded-full border border-line px-3 text-sm font-semibold" onClick={() => onCustomer(bill)}>
            Customer credit
          </button>
        ) : null}
      </footer>
    </aside>
  );
}

function Items({ bill, money }: { bill: Bill; money: (cents: number) => string }) {
  return (
    <div className="min-w-0 overflow-x-auto">
      <table className="w-full min-w-[18rem] text-left">
        <thead className="text-xs uppercase text-charcoal/50">
          <tr>
            <th className="py-2 pe-2 font-medium">#</th>
            <th className="py-2 pe-2 font-medium">Item</th>
            <th className="py-2 pe-2 font-medium">Qty</th>
            <th className="py-2 pe-2 text-end font-medium">Price</th>
            <th className="py-2 text-end font-medium">Total</th>
          </tr>
        </thead>
        <tbody>
          {bill.lines.map((line, index) => (
            <tr key={`${line.name}-${index}`} className="border-t border-line/70">
              <td className="py-2 pe-2 tabular-nums">{index + 1}</td>
              <td className="py-2 pe-2">
                <span className="font-medium">{line.name}</span>
                {line.detail ? <span className="block text-xs text-charcoal/50">{line.detail}</span> : null}
              </td>
              <td className="py-2 pe-2 tabular-nums">{line.quantity}</td>
              <td className="py-2 pe-2 text-end tabular-nums">{money(line.unitCents)}</td>
              <td className="py-2 text-end tabular-nums">{money(line.lineCents)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Totals bill={bill} money={money} />
    </div>
  );
}

function Payments({ bill, money }: { bill: Bill; money: (cents: number) => string }) {
  return (
    <div>
      <ul className="space-y-2">
        {bill.tenders.length === 0 ? <li className="text-charcoal/60">No tender was stored on this bill.</li> : null}
        {bill.tenders.map((tender, index) => (
          <li key={`${tender.method}-${index}`} className="flex justify-between gap-3">
            <span>{methodLabel(tender.method)}</span>
            <span className="tabular-nums">{money(tender.amountCents)}</span>
          </li>
        ))}
      </ul>
      <Totals bill={bill} money={money} />
    </div>
  );
}

function Tax({ bill, money }: { bill: Bill; money: (cents: number) => string }) {
  return (
    <div>
      <p className="text-charcoal/60">These amounts are the saved sale. Current menu prices and tax settings are not applied.</p>
      <Totals bill={bill} money={money} />
    </div>
  );
}

function Activity({ bill }: { bill: Bill }) {
  return (
    <ol className="space-y-2">
      {bill.activity.map((entry, index) => (
        <li key={`${entry.at}-${index}`}>
          <span className="font-medium">{entry.label}</span>
          <span className="mt-0.5 block text-xs text-charcoal/50">{formatDateTime(entry.at)}</span>
        </li>
      ))}
      <li className="text-charcoal/60">{bill.sync === "pending" ? "Waiting to sync to the server." : "Synced from the saved invoice."}</li>
    </ol>
  );
}

function Totals({ bill, money }: { bill: Bill; money: (cents: number) => string }) {
  return (
    <dl className="mt-4 space-y-1.5 border-t border-line pt-3">
      <Row label="Subtotal" value={money(bill.subtotalCents)} />
      {bill.discountCents > 0 ? <Row label="Discount" value={money(bill.discountCents)} /> : null}
      <Row label={savedVatLabel(bill.subtotalCents, bill.taxCents)} value={money(bill.taxCents)} />
      <Row label="Total" value={money(bill.totalCents)} strong />
      {bill.tenders.filter((tender) => tender.method !== "on_account").map((tender, index) => (
        <Row key={`${tender.method}-${index}`} label={`Paid (${methodLabel(tender.method)})`} value={money(tender.amountCents)} />
      ))}
      {bill.tenders.every((tender) => tender.method === "on_account") && bill.paidCents > 0 ? (
        <Row label="Paid" value={money(bill.paidCents)} />
      ) : null}
      {bill.onAccountCents > 0 ? <Row label="On account" value={money(bill.onAccountCents)} /> : null}
      <Row label="Due" value={money(bill.dueCents)} strong={bill.dueCents > 0} />
    </dl>
  );
}

function Row({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex justify-between gap-3 ${strong ? "font-semibold" : ""}`}>
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}
