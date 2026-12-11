import type { Customer } from "@ai-pos/shared-types";

export function CustomerRowIdentity({ customer }: { customer: Customer }) {
  return (
    <div className="min-w-0" data-customers="row">
      <span className="block truncate font-medium text-zinc-900 dark:text-zinc-50">
        {customer.company_name ?? customer.name}
      </span>
      <span className="block truncate text-xs text-zinc-500 dark:text-zinc-400">
        {[customer.code, customer.company_name ? customer.name : null, customer.phone].filter(Boolean).join(" · ")}
      </span>
    </div>
  );
}

/** Named checklist export. */
export function CustomerRow({ customer }: { customer: Customer }) {
  return <CustomerRowIdentity customer={customer} />;
}
