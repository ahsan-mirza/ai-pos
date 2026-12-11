import type { ReplenishmentSuggestion } from "@ai-pos/shared-types";
import { useState } from "react";
import { Banner, Drawer, PrimaryButton, QuietButton } from "../ui";
import { ReplenishmentItemSelector } from "./ReplenishmentItemSelector";
import { ReplenishmentReviewPanel } from "./ReplenishmentReviewPanel";
import { selectedPurchaseValueCents } from "./replenishmentMetrics";

export function CreateReplenishmentModal({
  mode,
  pending,
  quantities,
  currency,
  online,
  busy,
  onClose,
  onRecalculate,
  onAccept,
}: {
  mode: "recalculate" | "accept";
  pending: readonly ReplenishmentSuggestion[];
  quantities: Record<string, string>;
  currency: string;
  online: boolean;
  busy?: boolean;
  onClose: () => void;
  onRecalculate: () => Promise<void>;
  onAccept: (lines: { id: string; quantity: number }[]) => Promise<void>;
}) {
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const selected = pending.filter((row) => Number(quantities[row.id] ?? row.suggested_qty) > 0);
  const value = selectedPurchaseValueCents(pending, new Set(selected.map((row) => row.id)), quantities);

  async function run() {
    if (!online || saving || busy) return;
    setSaving(true);
    setError(null);
    try {
      if (mode === "recalculate") {
        await onRecalculate();
        onClose();
        return;
      }
      const lines = selected
        .map((row) => ({ id: row.id, quantity: Number(quantities[row.id] ?? row.suggested_qty) || 0 }))
        .filter((line) => line.quantity > 0);
      if (lines.length === 0) {
        setError("Select at least one suggestion with a quantity.");
        return;
      }
      await onAccept(lines);
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not complete replenishment.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Drawer
      title={mode === "recalculate" ? "Create Replenishment" : "Create orders"}
      wide
      onClose={onClose}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <QuietButton onClick={onClose} disabled={saving || busy}>
            Cancel
          </QuietButton>
          <PrimaryButton disabled={!online || saving || busy} onClick={() => void run()}>
            {saving || busy
              ? mode === "recalculate"
                ? "Calculating…"
                : "Creating…"
              : mode === "recalculate"
                ? "Calculate from stock"
                : "Create orders"}
          </PrimaryButton>
        </div>
      }
    >
      <div className="space-y-4" data-replenishment="create-modal">
        {!online ? <Banner tone="info">Replenishment needs a live connection.</Banner> : null}
        {error ? <Banner tone="error">{error}</Banner> : null}
        {mode === "recalculate" ? (
          <>
            <p className="text-sm text-zinc-600 dark:text-zinc-300">
              Runs the Business Pro replenishment service for this branch (lead time + review window + safety stock).
              Suggestions do not move stock.
            </p>
            <ReplenishmentItemSelector />
          </>
        ) : (
          <ReplenishmentReviewPanel rows={selected} quantities={quantities} currency={currency} purchaseValueCents={value} />
        )}
      </div>
    </Drawer>
  );
}
