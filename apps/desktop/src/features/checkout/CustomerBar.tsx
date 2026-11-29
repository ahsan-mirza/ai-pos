import { PAYMENT_TERMS_LABELS, PRICE_TIER_LABELS } from "@ai-pos/shared-types";
import { Building2, UserRound, X } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { customerCoupons, customerHistory, type IssuedCoupon } from "../../lib/api";
import type { RegisterCustomer } from "../../lib/tauri";
import type { CashierSession } from "../auth/session";
import { CreditBadge } from "./CreditBadge";
import { CustomerSearchPopover } from "./CustomerSearchPopover";
import { QuickAddCustomerModal } from "./QuickAddCustomerModal";

interface CustomerBarProps {
  customer: RegisterCustomer | null;
  currency: string;
  disabled?: boolean;
  /** On-account portion of the current sale, previewed on the credit badge. */
  pendingCents: number;
  onAttach: (customer: RegisterCustomer | null) => void;
}

function CustomerProfile({ customer }: { customer: RegisterCustomer }) {
  const [recent, setRecent] = useState<string[]>([]);
  const [coupons, setCoupons] = useState<IssuedCoupon[]>([]);
  const sizes = Object.entries(customer.preferred_sizes ?? {})
    .map(([key, value]) => `${key} ${value}`)
    .join(" · ");
  const birthday = customer.birthday?.slice(5, 10);
  const today = new Date().toISOString().slice(5, 10);
  useEffect(() => {
    let live = true;
    customerHistory(customer.id)
      .then((rows) => {
        if (live) {
          setRecent(rows.map((row) => [row.name, row.size, row.color].filter(Boolean).join(" ")));
        }
      })
      .catch(() => undefined);
    customerCoupons(customer.id)
      .then((rows) => {
        if (live) setCoupons(rows.filter((row) => row.status === "issued"));
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [customer.id]);
  if (!sizes && !customer.notes && !birthday && recent.length === 0 && coupons.length === 0) return null;
  return (
    <div className="mt-2 space-y-1 text-xs text-zinc-600 dark:text-white/60">
      {birthday === today ? <p className="font-semibold text-primary">Birthday today</p> : null}
      {sizes ? <p>Sizes {sizes}</p> : null}
      {customer.notes ? <p className="line-clamp-2">{customer.notes}</p> : null}
      {recent.length ? <p className="line-clamp-2">Last: {recent.join(", ")}</p> : null}
      {coupons.length ? <p className="line-clamp-2">Coupons: {coupons.map((row) => row.code).join(", ")}</p> : null}
    </div>
  );
}

/** Picks the customer who will owe a credit sale, and creates one from the typed search when nobody matches. */
export function CreditCustomerModal({
  session,
  onClose,
  onSelect,
}: {
  session: CashierSession;
  onClose: () => void;
  onSelect: (customer: RegisterCustomer) => void;
}) {
  const titleId = useId();
  const [adding, setAdding] = useState<string | null>(null);
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="modal-card max-w-md overflow-visible"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <h2 id={titleId} className="text-lg font-semibold text-zinc-950 dark:text-white">
          Customer for this credit sale
        </h2>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">Search by name, phone, or code.</p>
        <div className="relative mt-4 min-h-72">
          <CustomerSearchPopover startOpen inlineResults quoteNewCustomer onSelect={onSelect} onQuickAdd={setAdding} />
        </div>
        <div className="mt-4 flex justify-end">
          <button type="button" onClick={onClose} className="modal-cancel">
            Cancel
          </button>
        </div>
        {adding !== null ? (
          <QuickAddCustomerModal
            session={session}
            query={adding}
            onClose={() => setAdding(null)}
            onCreated={(created) => {
              setAdding(null);
              onSelect(created);
            }}
          />
        ) : null}
      </div>
    </div>
  );
}

/** Header lookup. Attaching a guest still fills the sale column; this only finds or creates them. */
export function GuestLookup({
  session,
  disabled = false,
  onAttach,
}: {
  session: CashierSession;
  disabled?: boolean;
  onAttach: (customer: RegisterCustomer) => void;
}) {
  const [adding, setAdding] = useState<string | null>(null);
  return (
    <>
      <CustomerSearchPopover disabled={disabled} onSelect={onAttach} onQuickAdd={setAdding} />
      {adding !== null ? (
        <QuickAddCustomerModal
          session={session}
          query={adding}
          onClose={() => setAdding(null)}
          onCreated={(created) => {
            setAdding(null);
            onAttach(created);
          }}
        />
      ) : null}
    </>
  );
}

export function CustomerBar({ customer, currency, disabled = false, pendingCents, onAttach }: CustomerBarProps) {
  if (customer === null) return null;

  const wholesale = customer.customer_type === "WHOLESALE";
  return (
      <div className="space-y-2">
        <div className="flex items-start gap-3 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-800/40 p-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-white">
            {wholesale ? <Building2 size={18} aria-hidden="true" /> : <UserRound size={18} aria-hidden="true" />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{customer.company_name ?? customer.name}</p>
            <p className="truncate text-xs text-zinc-600 dark:text-white/60">
              {[customer.company_name ? customer.name : null, customer.code, customer.trn_vat_number && `TRN ${customer.trn_vat_number}`]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              <span className="rounded-full bg-primary px-2 py-0.5 text-[0.625rem] font-semibold uppercase tracking-wide text-white">
                {PRICE_TIER_LABELS[customer.price_tier]}
              </span>
              {wholesale ? (
                <span className="rounded-full bg-zinc-100 dark:bg-white/10 px-2 py-0.5 text-[0.625rem] font-semibold uppercase tracking-wide text-zinc-700 dark:text-white/80">
                  {PAYMENT_TERMS_LABELS[customer.payment_terms]}
                </span>
              ) : null}
            </div>
            <CustomerProfile customer={customer} />
          </div>
          <button
            type="button"
            aria-label="Detach customer"
            disabled={disabled}
            onClick={() => onAttach(null)}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-zinc-600 dark:text-white/60 hover:bg-zinc-100 dark:hover:bg-white/10 hover:text-zinc-900 dark:hover:text-white disabled:opacity-40"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      {wholesale ? <CreditBadge customer={customer} currency={currency} pendingCents={pendingCents} /> : null}
    </div>
  );
}
