import type { PurchaseOrderCreate } from "@ai-pos/shared-types";
import { useState, type FormEvent } from "react";
import { blankLine, purchaseOrderLines, type DraftLine } from "../documentLines";
import { Banner, Drawer, Field, PrimaryButton, QuietButton, control } from "../ui";
import { PurchaseOrderLineEditor } from "./PurchaseOrderLineEditor";
import { PurchaseOrderSupplierSelector } from "./PurchaseOrderSupplierSelector";
import { PurchaseOrderTotals } from "./PurchaseOrderTotals";

function nextKey(): string {
  return globalThis.crypto?.randomUUID?.() ?? `line-${Date.now()}`;
}

export function PurchaseOrderFormModal({
  storeId,
  online,
  currency,
  itemLabel,
  onClose,
  onSave,
}: {
  storeId: string;
  online: boolean;
  currency: string;
  itemLabel: string;
  onClose: () => void;
  onSave: (body: PurchaseOrderCreate) => Promise<void>;
}) {
  const [supplier, setSupplier] = useState("");
  const [notes, setNotes] = useState("");
  const [expectedAt, setExpectedAt] = useState("");
  const [lines, setLines] = useState<DraftLine[]>(() => [blankLine(nextKey())]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!online || busy) return;
    if (supplier.trim().length < 2) {
      setError("Enter the supplier name.");
      return;
    }
    const payload = purchaseOrderLines(lines);
    if ("error" in payload) {
      setError(payload.error);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onSave({
        supplier_name: supplier.trim(),
        destination_store_id: storeId,
        expected_at: expectedAt || null,
        notes: notes.trim() || undefined,
        lines: payload.lines,
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not create the order.");
      setBusy(false);
      return;
    }
    setBusy(false);
  }

  return (
    <Drawer
      title="New purchase order"
      wide
      onClose={onClose}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <QuietButton onClick={onClose} disabled={busy}>
            Cancel
          </QuietButton>
          <PrimaryButton type="submit" form="po-form" disabled={busy || !online}>
            {busy ? "Saving…" : "Save draft"}
          </PrimaryButton>
        </div>
      }
    >
      <form id="po-form" className="space-y-5" onSubmit={(event) => void save(event)}>
        <p className="text-sm text-zinc-500">
          Drafts do not increase stock. Place the order, then post a goods receipt when inventory arrives.
        </p>
        {!online ? <Banner tone="info">Purchase order changes need a live connection.</Banner> : null}
        {error ? <Banner tone="error">{error}</Banner> : null}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <PurchaseOrderSupplierSelector value={supplier} onChange={setSupplier} />
          <Field label="Expected delivery">
            <input
              className={control}
              type="date"
              value={expectedAt}
              onChange={(event) => setExpectedAt(event.target.value)}
            />
          </Field>
        </div>
        <Field label="Notes / reference">
          <input className={control} value={notes} onChange={(event) => setNotes(event.target.value)} />
        </Field>

        <PurchaseOrderLineEditor
          lines={lines}
          onChange={setLines}
          storeId={storeId}
          online={online}
          itemLabel={itemLabel}
        />

        <PurchaseOrderTotals lines={lines} currency={currency} />
      </form>
    </Drawer>
  );
}
