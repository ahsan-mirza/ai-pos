import type { ReceiveRequest } from "@ai-pos/shared-types";
import { useState } from "react";
import type { PurchaseOrder } from "../api";
import { receiptLines, type ReceiptDraft } from "../documentLines";
import { Banner, Field, PrimaryButton, QuietButton, control } from "../ui";

export function PurchaseOrderReceiptPanel({
  order,
  pharmacy,
  online,
  busy,
  onClose,
  onReceive,
}: {
  order: PurchaseOrder;
  pharmacy: boolean;
  online: boolean;
  busy?: boolean;
  onClose: () => void;
  onReceive: (body: ReceiveRequest) => Promise<void>;
}) {
  const [drafts, setDrafts] = useState<Record<string, ReceiptDraft>>(() => {
    const initial: Record<string, ReceiptDraft> = {};
    for (const line of order.lines) {
      const outstanding = line.quantity_ordered - line.quantity_received;
      if (outstanding > 0) {
        initial[line.id] = { quantity: String(outstanding), lot: "", expiry: "" };
      }
    }
    return initial;
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function post() {
    if (!online || busy || saving) return;
    const payload = receiptLines(order.lines, drafts, pharmacy);
    if ("error" in payload) {
      setError(payload.error);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onReceive({ lines: payload.lines });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Receiving was refused.");
      setSaving(false);
      return;
    }
    setSaving(false);
  }

  return (
    <div className="space-y-4">
      <Banner tone="info">
        Receiving posts a goods receipt and books stock through the existing inventory service. Creating or placing a PO
        never increases on-hand.
      </Banner>
      {error ? <Banner tone="error">{error}</Banner> : null}
      {order.lines.map((line) => {
        const outstanding = line.quantity_ordered - line.quantity_received;
        if (outstanding <= 0) return null;
        const draft = drafts[line.id] ?? { quantity: "0", lot: "", expiry: "" };
        return (
          <div key={line.id} className="space-y-2 rounded-xl border border-zinc-200 p-3 dark:border-zinc-700">
            <p className="font-medium text-zinc-900 dark:text-zinc-50">{line.name}</p>
            <p className="text-xs text-zinc-500">
              Ordered {line.quantity_ordered} · Received {line.quantity_received} · Outstanding {outstanding}
            </p>
            <Field label="Receive now">
              <input
                className={control}
                inputMode="numeric"
                value={draft.quantity}
                onChange={(event) =>
                  setDrafts({ ...drafts, [line.id]: { ...draft, quantity: event.target.value.replace(/[^\d]/g, "") } })
                }
              />
            </Field>
            {pharmacy && line.lot_controlled ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Manufacturer lot" required>
                  <input
                    className={control}
                    value={draft.lot}
                    onChange={(event) => setDrafts({ ...drafts, [line.id]: { ...draft, lot: event.target.value } })}
                  />
                </Field>
                <Field label="Expiry" required>
                  <input
                    className={control}
                    type="date"
                    value={draft.expiry}
                    onChange={(event) => setDrafts({ ...drafts, [line.id]: { ...draft, expiry: event.target.value } })}
                  />
                </Field>
              </div>
            ) : null}
          </div>
        );
      })}
      <div className="flex flex-wrap justify-end gap-2">
        <QuietButton onClick={onClose} disabled={saving}>
          Cancel
        </QuietButton>
        <PrimaryButton onClick={() => void post()} disabled={!online || saving || busy}>
          {saving ? "Posting…" : "Post receipt"}
        </PrimaryButton>
      </div>
    </div>
  );
}
