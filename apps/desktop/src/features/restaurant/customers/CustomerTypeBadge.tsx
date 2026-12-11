import { PRICE_TIER_LABELS, type Customer } from "@ai-pos/shared-types";

export function CustomerTypeBadge({ customer }: { customer: Customer }) {
  const wholesale = customer.customer_type === "WHOLESALE";
  return (
    <span
      className={`inline-flex min-h-8 items-center rounded-full px-2.5 text-[11px] font-semibold ${
        wholesale
          ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
          : "bg-zinc-100 text-zinc-600 ring-1 ring-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-700"
      }`}
      data-customers="type-badge"
    >
      {wholesale ? PRICE_TIER_LABELS[customer.price_tier] : "Retail"}
    </span>
  );
}
