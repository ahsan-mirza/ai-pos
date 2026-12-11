import { formatMoney } from "@ai-pos/shared-types";
import { formatDateTime } from "@ai-pos/ui";
import { UserRound } from "lucide-react";
import type { Bill } from "../billHistory";
import { InvoiceStatusBadge } from "./InvoiceStatusBadge";
import { PaymentMethodBadge } from "./PaymentMethodBadge";
import { SaleChannelBadge } from "./SaleChannelBadge";

export function SaleInvoiceCell({ bill }: { bill: Bill }) {
  return <span className="font-semibold text-charcoal dark:text-zinc-100">{bill.invoice}</span>;
}

export function SaleWhenCell({ bill }: { bill: Bill }) {
  return <span className="whitespace-nowrap">{formatDateTime(bill.createdAt)}</span>;
}

export function SaleCustomerCell({ bill }: { bill: Bill }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      <UserRound size={14} aria-hidden="true" className="shrink-0 text-charcoal/40" />
      <span className="truncate">{bill.customer}</span>
    </span>
  );
}

export function SaleTotalCell({ bill }: { bill: Bill }) {
  return <span className="tabular-nums">{formatMoney(bill.totalCents, bill.currency)}</span>;
}

export function SalePaymentCell({ bill }: { bill: Bill }) {
  return <PaymentMethodBadge method={bill.paymentMethod} />;
}

export function SaleStatusCell({ bill }: { bill: Bill }) {
  return <InvoiceStatusBadge badge={bill.badge} />;
}

export function SaleChannelCell({ bill }: { bill: Bill }) {
  return <SaleChannelBadge channel={bill.channel} />;
}

export function SaleItemsCell({ bill }: { bill: Bill }) {
  return <span className="tabular-nums text-charcoal/70 dark:text-zinc-400">{bill.lines.length}</span>;
}
