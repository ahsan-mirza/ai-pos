import {
  activePriceOptions,
  formatMoney,
  priceOptionsPayload,
  type MenuPriceOption,
  type PriceDraft,
} from "@ai-pos/shared-types";
import { useEffect, useId, useMemo, useState } from "react";
import { inventoryApi, inventoryError, type PricingDisplayRow } from "../api";
import { cents } from "../resource";
import { Banner, Field, FormModal, PrimaryButton, QuietButton, control } from "../ui";
import { PortionChangeSummary } from "./PortionChangeSummary";
import { PortionPriceEditorTable } from "./PortionPriceEditorTable";
import { PortionPriceModalFooter } from "./PortionPriceModalFooter";
import { PortionPriceModalHeader } from "./PortionPriceModalHeader";
import { PortionPriceModalShell } from "./PortionPriceModalShell";
import { PortionPricePreview } from "./PortionPricePreview";
import { PortionProductSummary } from "./PortionProductSummary";
import { PriceChangePreview } from "./PriceChangePreview";
import { PriceDisplay } from "./PriceDisplay";
import {
  baselinesFromOptions,
  draftsFromOptions,
  hasDirtyPortionChanges,
  movePortionDraft,
  portionChangeStats,
  portionPreviewLines,
  stalePortionBaselines,
  validatePortionDrafts,
  type PortionBaseline,
} from "./portionPriceHelpers";

function optionsForEditor(row: PricingDisplayRow): MenuPriceOption[] {
  const options = (row.price_options as MenuPriceOption[] | undefined) ?? [];
  if (options.length > 0) return options;
  return activePriceOptions(options);
}

export function PriceEditorModal({
  row,
  currency,
  fnb,
  online,
  onClose,
  onSaved,
}: {
  row: PricingDisplayRow;
  currency: string;
  fnb: boolean;
  online: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const titleId = useId();
  const initialOptions = optionsForEditor(row);
  const hasPortions = fnb && activePriceOptions(initialOptions).length >= 2;

  const [retail, setRetail] = useState((row.retail_price_cents / 100).toFixed(2));
  const [baselines, setBaselines] = useState<PortionBaseline[]>(() => baselinesFromOptions(initialOptions));
  const [portionRows, setPortionRows] = useState<PriceDraft[]>(() => draftsFromOptions(initialOptions));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showErrors, setShowErrors] = useState(false);

  const previewLines = useMemo(() => portionPreviewLines(portionRows, baselines), [portionRows, baselines]);
  const stats = useMemo(() => portionChangeStats(previewLines), [previewLines]);
  const validation = useMemo(() => validatePortionDrafts(portionRows), [portionRows]);
  const dirtyPortions = hasDirtyPortionChanges(portionRows, baselines);
  const hasValidPortionChanges = dirtyPortions && validation.issues.length === 0;

  const nextRetail = cents(retail);
  const retailDirty = nextRetail > 0 && nextRetail !== row.retail_price_cents;

  function requestClose() {
    if (busy) return;
    const dirty = hasPortions ? dirtyPortions : retailDirty;
    if (dirty && !window.confirm("Discard unsaved changes?")) return;
    onClose();
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || busy) return;
      const dirty = hasPortions ? dirtyPortions : retailDirty;
      if (dirty && !window.confirm("Discard unsaved changes?")) return;
      onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, dirtyPortions, hasPortions, onClose, retailDirty]);

  function patchPortion(index: number, part: Partial<PriceDraft>) {
    setPortionRows((current) => current.map((item, at) => (at === index ? { ...item, ...part } : item)));
  }

  async function savePortions() {
    if (!online || busy) return;
    setShowErrors(true);
    if (validation.issues.length > 0) {
      setError(validation.listError ?? "Check the portion prices.");
      return;
    }
    if (!dirtyPortions) return;

    setBusy(true);
    setError(null);
    try {
      const latest = await inventoryApi.priceOptions(row.product_id);
      const latestOptions = latest as MenuPriceOption[];
      if (stalePortionBaselines(baselines, latestOptions)) {
        setBaselines(baselinesFromOptions(latestOptions));
        setError("Portion prices changed on the server. Review the latest values against your edits and try again.");
        setBusy(false);
        return;
      }

      let payload: ReturnType<typeof priceOptionsPayload>;
      try {
        payload = priceOptionsPayload(portionRows, (value) => {
          const amount = Number(value);
          if (!Number.isFinite(amount) || amount <= 0) return null;
          if (!/^\d+(\.\d{1,2})?$/.test(value.trim())) return null;
          return Math.round(amount * 100);
        });
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Check the portion prices.");
        setBusy(false);
        return;
      }
      if (!payload) {
        setError("Enter at least two named portion prices greater than zero.");
        setBusy(false);
        return;
      }

      await inventoryApi.replacePriceOptions(row.product_id, payload);
      const active = payload.options.filter((item) => item.is_active);
      const lowest = Math.min(...active.map((item) => item.price_cents));
      if (Number.isFinite(lowest) && lowest > 0) {
        await inventoryApi.updatePrice(row.product_id, { retail_price_cents: lowest }).catch(() =>
          inventoryApi.updateProduct(row.product_id, { price_cents: lowest }),
        );
      }
      onSaved(`Portion prices updated for ${row.name}. Past sales keep the price they were rung up at.`);
    } catch (caught) {
      setError(inventoryError(caught, "The price was not changed."));
      setBusy(false);
      return;
    }
    setBusy(false);
  }

  async function saveRetail() {
    if (!online || busy) return;
    if (nextRetail <= 0) {
      setError("Enter a selling price greater than zero.");
      return;
    }
    if (!retailDirty) return;
    setBusy(true);
    setError(null);
    try {
      await inventoryApi
        .updatePrice(row.product_id, { retail_price_cents: nextRetail })
        .catch(() => inventoryApi.updateProduct(row.product_id, { price_cents: nextRetail }));
      onSaved(
        `Selling price for ${row.name} is now ${formatMoney(nextRetail, currency)}. Past sales keep the price they were rung up at.`,
      );
    } catch (caught) {
      setError(inventoryError(caught, "The price was not changed."));
      setBusy(false);
      return;
    }
    setBusy(false);
  }

  if (!hasPortions) {
    return (
      <FormModal
        title="Update price"
        subtitle={row.name}
        onClose={requestClose}
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            <QuietButton onClick={requestClose} disabled={busy}>
              Cancel
            </QuietButton>
            <PrimaryButton onClick={() => void saveRetail()} disabled={busy || !online || !retailDirty}>
              {busy ? "Saving…" : "Save price"}
            </PrimaryButton>
          </div>
        }
      >
        <div className="space-y-4">
          {!online ? <Banner tone="info">Price changes need a live connection.</Banner> : null}
          {error ? <Banner tone="error">{error}</Banner> : null}
          <Field label="Current price">
            <p className="text-base font-semibold">
              <PriceDisplay cents={row.retail_price_cents} currency={currency} />
            </p>
          </Field>
          <Field label="New price" required>
            <input
              className={control}
              inputMode="decimal"
              aria-label="New selling price"
              value={retail}
              onChange={(event) => setRetail(event.target.value)}
              required
            />
          </Field>
          <PriceChangePreview
            lines={[
              {
                id: row.product_id,
                name: row.name,
                beforeCents: row.retail_price_cents,
                afterCents: nextRetail > 0 ? nextRetail : null,
              },
            ]}
            currency={currency}
          />
        </div>
      </FormModal>
    );
  }

  const footerStatus = !online
    ? "Price changes need a live connection."
    : !dirtyPortions
      ? "No price changes yet."
      : stats.affected > 0
        ? `${stats.affected} item${stats.affected === 1 ? "" : "s"} will change.`
        : "Unsaved portion changes.";

  return (
    <PortionPriceModalShell
      labelledBy={titleId}
      onBackdropClose={requestClose}
      header={
        <div id={titleId}>
          <PortionPriceModalHeader
            title="Edit portion prices"
            subtitle="Update the portion prices for this menu item."
            onClose={requestClose}
            closeDisabled={busy}
          />
        </div>
      }
      footer={
        <PortionPriceModalFooter
          status={footerStatus}
          busy={busy}
          saveDisabled={!online || !hasValidPortionChanges}
          onCancel={requestClose}
          onSave={() => void savePortions()}
        />
      }
    >
      <div className="space-y-4">
        <PortionProductSummary row={row} />
        {!online ? <Banner tone="info">Price changes need a live connection.</Banner> : null}
        {error ? <Banner tone="error">{error}</Banner> : null}
        {showErrors && validation.listError ? <Banner tone="error">{validation.listError}</Banner> : null}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_16rem] lg:items-start">
          <div className="space-y-4">
            <PortionPriceEditorTable
              drafts={portionRows}
              lines={previewLines}
              currency={currency}
              fieldErrors={showErrors ? validation.byKey : {}}
              disabled={busy}
              onChange={patchPortion}
              onMove={(index, direction) => setPortionRows((current) => movePortionDraft(current, index, direction))}
              onRemove={(index) => setPortionRows((current) => current.filter((_, at) => at !== index))}
              onAdd={() => setPortionRows((current) => [...current, { name: "", price: "", active: true }])}
            />
            <PortionPricePreview lines={previewLines} currency={currency} />
          </div>
          <PortionChangeSummary stats={stats} />
        </div>
      </div>
    </PortionPriceModalShell>
  );
}
