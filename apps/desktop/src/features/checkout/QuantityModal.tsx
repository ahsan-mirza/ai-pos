import {
  activePriceOptions,
  formatMoney,
  priceOptionError,
  type MenuPriceOption,
  type ProductUpsert,
} from "@ai-pos/shared-types";
import { useEffect, useId, useRef, useState } from "react";
import {
  ModalActionBar,
  PortionSelector,
  PriceSummary,
  ProductModalHeader,
  QuantityStepper,
} from "./productSelection";
import { claimSubmit, parseSellQuantity, releaseSubmit, sellLineTotalCents } from "./sellQuantity";

interface QuantityModalProps {
  product: ProductUpsert;
  onClose: () => void;
  /** Returns false when the cart refused the quantity, so the dialog stays open. */
  onConfirm: (quantity: number, option: MenuPriceOption | null) => boolean;
  options?: readonly MenuPriceOption[];
  currency?: string;
  initialQuantity?: number;
  initialOptionId?: string | null;
  editing?: boolean;
}

/** Quantity, and a portion when the item has more than one active price, before the line is added. */
export function QuantityModal({
  product,
  onClose,
  onConfirm,
  options = [],
  currency,
  initialQuantity = 1,
  initialOptionId = null,
  editing = false,
}: QuantityModalProps) {
  const titleId = useId();
  const summaryId = useId();
  const active = activePriceOptions(options);
  const needsPortion = active.length >= 2;
  const money = currency ?? product.currency ?? "AED";
  const [selectedId, setSelectedId] = useState<string | null>(initialOptionId);
  const [quantity, setQuantity] = useState(String(initialQuantity));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const selected = active.find((option) => option.id === selectedId) ?? null;
  const unitCents = needsPortion ? (selected?.price_cents ?? null) : product.price_cents;
  const count = parseSellQuantity(quantity);
  const total = unitCents === null ? null : sellLineTotalCents(unitCents, quantity);
  const blocked = saving || (needsPortion && selected === null) || count === null;
  const missingPortion = needsPortion && selected === null;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const confirmLabel = (() => {
    if (needsPortion && selected && count !== null && total !== null) {
      return `${editing ? "Update" : "Add"} ${count} × ${selected.name} — ${formatMoney(total, money)}`;
    }
    if (count !== null && total !== null) {
      return `${editing ? "Update" : "Add"} ${count} — ${formatMoney(total, money)}`;
    }
    if (editing) return "Update item";
    return "Add to Sale";
  })();

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-charcoal/40 p-0 backdrop-blur-[0.5rem] sm:items-center sm:p-[var(--pos-space-4)]"
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={summaryId}
        className="flex max-h-[100dvh] w-full min-w-0 max-w-md flex-col overflow-hidden rounded-t-[1.25rem] bg-white text-charcoal shadow-2xl sm:max-h-[92dvh] sm:rounded-[1.25rem] dark:bg-zinc-900 dark:text-zinc-100"
      >
        <div className="border-b border-zinc-100 px-[var(--pos-space-5)] pb-[var(--pos-space-4)] pt-[var(--pos-space-5)] dark:border-zinc-800">
          <ProductModalHeader
            titleId={titleId}
            name={product.name}
            category={product.category}
            imageSrc={product.thumb_url ?? product.image_url}
            description={
              needsPortion
                ? "Choose a portion and quantity to add to the sale."
                : "Choose a quantity to add to the sale."
            }
            onClose={onClose}
          />
        </div>
        <form
          className="flex min-h-0 flex-1 flex-col"
          onSubmit={(event) => {
            event.preventDefault();
            if (savingRef.current || saving) return;
            if (needsPortion) {
              const problem = priceOptionError(active, selectedId);
              if (problem || !selected) {
                setError(problem === "Choose an option." ? "Choose a portion." : (problem ?? "Choose a portion."));
                return;
              }
            }
            if (count === null) {
              setError("Enter a quantity of at least 1.");
              return;
            }
            if (!claimSubmit(savingRef)) return;
            setSaving(true);
            const accepted = onConfirm(count, needsPortion ? selected : null);
            if (accepted) onClose();
            else {
              releaseSubmit(savingRef);
              setSaving(false);
              setError("That quantity could not be added.");
            }
          }}
        >
          <div className="custom-scrollbar min-h-0 flex-1 space-y-[var(--pos-space-5)] overflow-x-hidden overflow-y-auto px-[var(--pos-space-5)] py-[var(--pos-space-5)]">
            {needsPortion ? (
              <PortionSelector
                options={active}
                selectedId={selectedId}
                currency={money}
                onSelect={(optionId) => {
                  setSelectedId(optionId);
                  setError(null);
                }}
              />
            ) : null}
            {missingPortion ? (
              <p role="status" className="rounded-[var(--pos-radius-lg)] bg-amber-50 px-[var(--pos-space-3)] py-[0.625rem] text-[length:var(--pos-text-base)] font-medium text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
                No portion selected
              </p>
            ) : null}
            <QuantityStepper
              id="sell-quantity"
              autoFocus={!needsPortion}
              value={quantity}
              onChange={(value) => {
                setQuantity(value);
                setError(null);
              }}
            />
            <PriceSummary
              id={summaryId}
              unitCents={unitCents}
              quantity={count}
              totalCents={total}
              currency={money}
            />
            {error ? (
              <p role="alert" className="text-[length:var(--pos-text-base)] font-medium text-red-600 dark:text-red-400">
                {error}
              </p>
            ) : null}
          </div>
          <div className="shrink-0 border-t border-zinc-100 px-[var(--pos-space-5)] py-[var(--pos-space-4)] dark:border-zinc-800">
            <ModalActionBar cancelLabel="Cancel" confirmLabel={confirmLabel} confirmDisabled={blocked} onCancel={onClose} />
          </div>
        </form>
      </div>
    </div>
  );
}
