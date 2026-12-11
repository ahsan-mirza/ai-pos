import { formatMoney, type Customer } from "@ai-pos/shared-types";

export function CustomerBalanceBadge({ customer, currency }: { customer: Customer; currency: string }) {
  if (customer.overdue_cents > 0) {
    return (
      <span
        className="inline-flex min-h-8 items-center rounded-full bg-accent px-2.5 text-[11px] font-semibold tabular-nums text-white"
        data-customers="balance-badge"
      >
        {formatMoney(customer.overdue_cents, currency)}
      </span>
    );
  }
  if (customer.open_invoice_count > 0) {
    return (
      <span className="text-xs text-zinc-500" data-customers="balance-badge">
        {customer.open_invoice_count} open {customer.open_invoice_count === 1 ? "invoice" : "invoices"}
      </span>
    );
  }
  return (
    <span className="text-xs text-zinc-400" data-customers="balance-badge">
      Clear
    </span>
  );
}
