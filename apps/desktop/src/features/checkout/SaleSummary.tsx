import type { ReactNode } from "react";
import { CurrencyAmount } from "../../components/CurrencyAmount";
import type { CartTotals } from "./cart";

interface SaleSummaryProps {
  totals: CartTotals;
  currency: string;
  /** Standard VAT rate in basis points, or null when the business charges no VAT. */
  taxRateBps: number | null;
  promotionCents: number;
  /** Cashier discounts on the sale. */
  discountCents?: number;
  /** Rendered beside the total row, e.g. the payment sheet's fold toggle. */
  action?: ReactNode;
  /** Restaurant bills: service charge (inside the total) and tip (on top), and which tab is being paid. */
  serviceChargeCents?: number;
  serviceChargeTaxCents?: number;
  tipCents?: number;
  settling?: string | null;
}

/** Stacked subtotal / tax / total for the Current Sale panel. Payable amount also lives on Pay. */
export function SaleSummary({
  totals,
  currency,
  taxRateBps,
  promotionCents,
  discountCents = 0,
  action,
  serviceChargeCents = 0,
  serviceChargeTaxCents = 0,
  tipCents = 0,
  settling = null,
}: SaleSummaryProps) {
  const wholesaleSavings = Math.max(totals.retailSubtotal - totals.chargedSubtotal - promotionCents - discountCents, 0);
  const includedOnly = totals.exclusiveTax === 0 && totals.inclusiveTax > 0;
  const taxLabel = includedOnly
    ? "VAT included"
    : taxRateBps
      ? `Tax (${(taxRateBps / 100).toLocaleString(undefined, { maximumFractionDigits: 2 })}%)`
      : "Tax";
  // totals.total already includes promotions and cashier discounts; tip/service sit on top.
  const payable = totals.total + serviceChargeCents + serviceChargeTaxCents + tipCents;
  const parts = [
    { label: "Subtotal", cents: includedOnly ? totals.total : totals.subtotal, sign: "", strong: false },
    { label: taxLabel, cents: totals.tax + serviceChargeTaxCents, sign: "", strong: false },
    ...(serviceChargeCents > 0 ? [{ label: "Service", cents: serviceChargeCents, sign: "", strong: false }] : []),
    ...(tipCents > 0 ? [{ label: "Tip", cents: tipCents, sign: "", strong: false }] : []),
    ...(promotionCents > 0 ? [{ label: "Promotions", cents: promotionCents, sign: "−", strong: false }] : []),
    ...(discountCents > 0 ? [{ label: "Discounts", cents: discountCents, sign: "−", strong: false }] : []),
    ...(wholesaleSavings > 0 ? [{ label: "Saved vs retail", cents: wholesaleSavings, sign: "−", strong: false }] : []),
    { label: "Total", cents: Math.max(payable, 0), sign: "", strong: true },
  ];

  return (
    <dl className="font-sans tabular-nums" data-sale-summary="stacked">
      <div className="space-y-1.5">
        {parts.map((part) => (
          <div
            key={part.label}
            className={`flex items-center justify-between gap-3 ${
              part.strong ? "pt-1 text-base font-bold text-zinc-950 dark:text-white" : "text-sm text-zinc-500 dark:text-zinc-400"
            }`}
          >
            <dt className={part.strong ? "font-bold text-zinc-950 dark:text-white" : undefined}>{part.label}</dt>
            <dd className={part.sign ? "font-semibold text-primary" : part.strong ? "text-zinc-950 dark:text-white" : "text-zinc-800 dark:text-zinc-200"}>
              <CurrencyAmount cents={part.cents} currency={currency} size={part.strong ? "line" : "summary"} sign={part.sign ?? ""} />
            </dd>
          </div>
        ))}
        {action ? <div className="flex justify-end pt-0.5">{action}</div> : null}
      </div>
      {settling ? <p className="mt-1 truncate text-xs font-medium text-primary">{settling}</p> : null}
    </dl>
  );
}
