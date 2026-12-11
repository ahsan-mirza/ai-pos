import type { PriceTier } from "@ai-pos/shared-types";
import { useState, type FormEvent } from "react";
import { useBusinessCurrency } from "../../checkout/currency";
import { inventoryApi, inventoryError, type ProductRow } from "../api";
import { cents } from "../resource";
import { Banner, Field, PrimaryButton, QuietButton, control } from "../ui";
import { PriceAdjustmentEditor, type PriceChangeDraftLine } from "./PriceAdjustmentEditor";
import { PriceChangeImpactPreview, draftImpactLines } from "./PriceChangeImpactPreview";
import { PriceChangeScheduleEditor, defaultPriceChangeRunAt } from "./PriceChangeScheduleEditor";
import { PriceChangeScopeSelector } from "./PriceChangeScopeSelector";

export function PriceChangeFormModal({
  storeId,
  online,
  showTiers = true,
  onClose,
  onCreated,
}: {
  storeId: string | null;
  online: boolean;
  showTiers?: boolean;
  onClose: () => void;
  onCreated: (name: string) => void;
}) {
  const currency = useBusinessCurrency();
  const [name, setName] = useState("");
  const [runAt, setRunAt] = useState(defaultPriceChangeRunAt);
  const [note, setNote] = useState("");
  const [lines, setLines] = useState<PriceChangeDraftLine[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<"edit" | "confirm">("edit");

  function addProduct(product: ProductRow) {
    setLines((current) =>
      current.some((line) => line.product_id === product.id)
        ? current
        : [
            ...current,
            {
              product_id: product.id,
              name: product.name,
              sku: product.sku,
              current: product.price_cents,
              next: "",
              tiers: {},
            },
          ],
    );
  }

  function buildPayload() {
    return lines.map((line) => {
      const retail = line.next.trim() ? cents(line.next) : null;
      const tier_prices = Object.fromEntries(
        Object.entries(line.tiers)
          .map(([tier, value]) => [tier, value && value.trim() ? cents(value) : null] as const)
          .filter((entry): entry is readonly [string, number] => entry[1] !== null),
      ) as Partial<Record<PriceTier, number>>;
      return {
        product_id: line.product_id,
        retail_price_cents: retail,
        tier_prices,
      };
    });
  }

  function validate(): string | null {
    if (!name.trim()) return "Name the price change.";
    if (!runAt) return "Choose when the change should run.";
    const payload = buildPayload();
    if (payload.length === 0) return "Add at least one product.";
    if (payload.some((line) => line.retail_price_cents === null && Object.keys(line.tier_prices).length === 0)) {
      return "Give every product a new retail or tier price.";
    }
    return null;
  }

  function goConfirm(event: FormEvent) {
    event.preventDefault();
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    setStep("confirm");
  }

  async function save() {
    const problem = validate();
    if (problem) {
      setError(problem);
      setStep("edit");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await inventoryApi.createPriceChange({
        name: name.trim(),
        run_at: new Date(runAt).toISOString(),
        note: note.trim(),
        lines: buildPayload(),
      });
      onCreated(name.trim());
    } catch (caught) {
      setError(inventoryError(caught, "Could not schedule the change."));
      setStep("edit");
    } finally {
      setBusy(false);
    }
  }

  const { preview } = draftImpactLines(lines);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="New price change"
        data-price-change-form="modal"
        className="relative z-10 flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl dark:bg-zinc-950"
      >
        <div className="flex items-start justify-between gap-3 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
          <div>
            <h3 className="text-base font-semibold">{step === "confirm" ? "Confirm schedule" : "New price change"}</h3>
            <p className="mt-0.5 text-sm text-zinc-500">
              {step === "confirm"
                ? "Review the impact, then schedule. Past sales keep the price they used."
                : "Prices switch over at the time you set; registers pick them up on their next catalogue sync."}
            </p>
          </div>
          <QuietButton onClick={onClose}>Close</QuietButton>
        </div>
        <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto p-4">
          {step === "edit" ? (
            <form id="create-price-change" className="space-y-3" onSubmit={goConfirm}>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Name" required>
                  <input className={control} value={name} maxLength={120} required onChange={(event) => setName(event.target.value)} />
                </Field>
                <PriceChangeScheduleEditor value={runAt} onChange={setRunAt} />
              </div>
              <Field label="Note">
                <input className={control} value={note} maxLength={255} onChange={(event) => setNote(event.target.value)} />
              </Field>
              <PriceChangeScopeSelector
                storeId={storeId}
                online={online}
                selectedIds={lines.map((line) => line.product_id)}
                onPick={addProduct}
              />
              <PriceAdjustmentEditor lines={lines} onChange={setLines} showTiers={showTiers} />
              <PriceChangeImpactPreview lines={lines} currency={currency} />
              {error ? <Banner tone="error">{error}</Banner> : null}
            </form>
          ) : (
            <div className="space-y-3">
              <dl className="grid gap-2 rounded-2xl border border-zinc-200 p-3 text-sm sm:grid-cols-2 dark:border-zinc-800">
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Name</dt>
                  <dd className="font-semibold">{name.trim()}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Apply at</dt>
                  <dd className="font-semibold">{new Date(runAt).toLocaleString()}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Products</dt>
                  <dd className="font-semibold tabular-nums">{preview.length}</dd>
                </div>
                {note.trim() ? (
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Note</dt>
                    <dd>{note.trim()}</dd>
                  </div>
                ) : null}
              </dl>
              <PriceChangeImpactPreview lines={lines} currency={currency} />
              {error ? <Banner tone="error">{error}</Banner> : null}
            </div>
          )}
        </div>
        <div className="flex flex-wrap justify-end gap-2 border-t border-zinc-200 px-4 py-3 dark:border-zinc-800">
          {step === "confirm" ? (
            <>
              <QuietButton onClick={() => setStep("edit")} disabled={busy}>
                Back
              </QuietButton>
              <PrimaryButton onClick={() => void save()} disabled={busy || !online}>
                {busy ? "Scheduling…" : "Schedule change"}
              </PrimaryButton>
            </>
          ) : (
            <>
              <QuietButton onClick={onClose} disabled={busy}>
                Cancel
              </QuietButton>
              <PrimaryButton type="submit" form="create-price-change" disabled={busy || !online}>
                Review & schedule
              </PrimaryButton>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
