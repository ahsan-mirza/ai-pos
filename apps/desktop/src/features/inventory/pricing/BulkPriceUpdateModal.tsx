import type { BulkPriceUpdate } from "@ai-pos/shared-types";
import { useMemo, useState } from "react";
import { inventoryApi, inventoryError, type PricingDisplayRow } from "../api";
import { Banner, FormModal, Field, PrimaryButton, QuietButton, control } from "../ui";
import { PriceChangePreview, type PricePreviewLine } from "./PriceChangePreview";

type BulkMode = "adjust_percent" | "fixed";

function applyPreview(row: PricingDisplayRow, mode: BulkMode, raw: string): number | null {
  if (mode === "adjust_percent") {
    const percent = Number(raw);
    if (!Number.isFinite(percent) || raw.trim() === "") return null;
    return Math.max(0, Math.round(row.retail_price_cents * (1 + percent / 100)));
  }
  const signed = Number(raw);
  if (!Number.isFinite(signed) || raw.trim() === "") return null;
  return Math.max(0, row.retail_price_cents + Math.round(signed * 100));
}

export function BulkPriceUpdateModal({
  rows,
  currency,
  online,
  onClose,
  onSaved,
}: {
  rows: readonly PricingDisplayRow[];
  currency: string;
  online: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [mode, setMode] = useState<BulkMode>("adjust_percent");
  const [value, setValue] = useState("5");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<"edit" | "preview">("edit");

  const preview = useMemo(() => {
    const lines: PricePreviewLine[] = [];
    let invalid = 0;
    for (const row of rows) {
      const after = applyPreview(row, mode, value);
      if (after == null || after <= 0 || after === row.retail_price_cents) {
        invalid += 1;
        continue;
      }
      lines.push({
        id: row.product_id,
        name: row.name,
        beforeCents: row.retail_price_cents,
        afterCents: after,
      });
    }
    return { lines, invalid };
  }, [mode, rows, value]);

  async function apply() {
    if (!online || busy || preview.lines.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      if (mode === "adjust_percent") {
        const percent = Number(value);
        const body: BulkPriceUpdate = {
          product_ids: preview.lines.map((line) => line.id),
          price_tier: "RETAIL",
          mode: "adjust_percent",
          percent_bps: Math.round(percent * 100),
        };
        const result = await inventoryApi.bulkUpdatePrices(body);
        onSaved(`Updated ${result.updated} price${result.updated === 1 ? "" : "s"}${result.skipped ? `, skipped ${result.skipped}` : ""}. Past sales keep their original prices.`);
      } else {
        let updated = 0;
        for (const line of preview.lines) {
          if (line.afterCents == null) continue;
          await inventoryApi
            .updatePrice(line.id, { retail_price_cents: line.afterCents })
            .catch(() => inventoryApi.updateProduct(line.id, { price_cents: line.afterCents }));
          updated += 1;
        }
        onSaved(`Updated ${updated} price${updated === 1 ? "" : "s"}. Past sales keep their original prices.`);
      }
    } catch (caught) {
      setError(inventoryError(caught, "Bulk price update failed."));
      setBusy(false);
      return;
    }
    setBusy(false);
  }

  return (
    <FormModal
      title="Bulk price update"
      subtitle={`${rows.length} selected`}
      onClose={onClose}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <QuietButton onClick={onClose} disabled={busy}>
            Cancel
          </QuietButton>
          {step === "edit" ? (
            <PrimaryButton onClick={() => setStep("preview")} disabled={!online || preview.lines.length === 0}>
              Preview
            </PrimaryButton>
          ) : (
            <>
              <QuietButton onClick={() => setStep("edit")} disabled={busy}>
                Back
              </QuietButton>
              <PrimaryButton onClick={() => void apply()} disabled={busy || !online || preview.lines.length === 0}>
                {busy ? "Applying…" : "Confirm update"}
              </PrimaryButton>
            </>
          )}
        </div>
      }
    >
      <div className="space-y-4">
        {!online ? <Banner tone="info">Bulk updates need a live connection.</Banner> : null}
        {error ? <Banner tone="error">{error}</Banner> : null}
        {step === "edit" ? (
          <>
            <Field label="Adjustment">
              <select
                className={control}
                value={mode}
                onChange={(event) => setMode(event.target.value as BulkMode)}
                aria-label="Bulk adjustment mode"
              >
                <option value="adjust_percent">Percentage increase / decrease</option>
                <option value="fixed">Fixed amount increase / decrease</option>
              </select>
            </Field>
            <Field
              label={mode === "adjust_percent" ? "Percent" : "Amount"}
              hint={mode === "adjust_percent" ? "Use 5 for +5% or -5 for a decrease." : "Use 1.00 to raise by one unit of currency, or -1.00 to lower."}
            >
              <input className={control} inputMode="decimal" value={value} onChange={(event) => setValue(event.target.value)} />
            </Field>
            <p className="text-sm text-zinc-500">Applies to the retail selling price of selected items only. Portion prices are edited per item.</p>
          </>
        ) : (
          <PriceChangePreview lines={preview.lines} currency={currency} invalidCount={preview.invalid} />
        )}
      </div>
    </FormModal>
  );
}
