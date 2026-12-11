import { formatMoney, type ReceiveRequest } from "@ai-pos/shared-types";
import { useState } from "react";
import type { PurchaseOrder } from "../api";
import { Banner, Drawer, Field, PrimaryButton, QuietButton, control } from "../ui";
import { PurchaseOrderReceiptPanel } from "./PurchaseOrderReceiptPanel";
import { PurchaseOrderStatusBadge } from "./PurchaseOrderStatusBadge";
import { PurchaseOrderTimeline } from "./PurchaseOrderTimeline";
import { PurchaseOrderTotals } from "./PurchaseOrderTotals";
import { canCancel, canEditDraft, canPlace, canReceive } from "./purchaseOrderMetrics";

export function PurchaseOrderDetailsDrawer({
  order,
  currency,
  pharmacy,
  online,
  canWrite,
  busy,
  error,
  onClose,
  onSaveDraft,
  onPlace,
  onReceive,
  onCancel,
}: {
  order: PurchaseOrder;
  currency: string;
  pharmacy: boolean;
  online: boolean;
  canWrite: boolean;
  busy?: boolean;
  error?: string | null;
  onClose: () => void;
  onSaveDraft: (lines: { product_id: string; quantity_ordered: number; unit_cost_cents: number }[]) => Promise<void>;
  onPlace: () => Promise<void>;
  onReceive: (body: ReceiveRequest) => Promise<void>;
  onCancel: () => Promise<void>;
}) {
  const [mode, setMode] = useState<"detail" | "receive">("detail");
  const [draftQty, setDraftQty] = useState<Record<string, string>>({});
  const [localError, setLocalError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const receiving = canReceive(order);

  async function saveDraft() {
    if (!online || saving) return;
    const lines = order.lines.map((line) => {
      const quantity = Number(draftQty[line.id] ?? line.quantity_ordered);
      return { product_id: line.product_id, quantity_ordered: quantity, unit_cost_cents: line.unit_cost_cents };
    });
    if (lines.some((line) => !Number.isInteger(line.quantity_ordered) || line.quantity_ordered < 1)) {
      setLocalError("Each line needs a whole quantity of at least 1.");
      return;
    }
    setSaving(true);
    setLocalError(null);
    try {
      await onSaveDraft(lines);
    } catch (caught) {
      setLocalError(caught instanceof Error ? caught.message : "Could not update the draft.");
    } finally {
      setSaving(false);
    }
  }

  if (mode === "receive") {
    return (
      <Drawer title={`Receive ${order.number}`} wide onClose={onClose}>
        <PurchaseOrderReceiptPanel
          order={order}
          pharmacy={pharmacy}
          online={online}
          busy={busy || saving}
          onClose={() => setMode("detail")}
          onReceive={async (body) => {
            await onReceive(body);
            setMode("detail");
          }}
        />
      </Drawer>
    );
  }

  return (
    <Drawer
      title={order.number}
      wide
      onClose={onClose}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <QuietButton onClick={onClose} disabled={saving || busy}>
            Close
          </QuietButton>
          {canWrite && canEditDraft(order) ? (
            <>
              <QuietButton disabled={!online || saving || busy} onClick={() => void saveDraft()}>
                Save draft
              </QuietButton>
              <PrimaryButton disabled={!online || saving || busy} onClick={() => void onPlace()}>
                Place order
              </PrimaryButton>
            </>
          ) : null}
          {canWrite && receiving ? (
            <PrimaryButton disabled={!online || busy} onClick={() => setMode("receive")}>
              Receive goods
            </PrimaryButton>
          ) : null}
          {canWrite && canCancel(order) ? (
            <QuietButton disabled={!online || busy} onClick={() => void onCancel()}>
              Cancel order
            </QuietButton>
          ) : null}
        </div>
      }
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <PurchaseOrderStatusBadge status={order.status} />
          <span className="text-sm text-zinc-500">{order.destination_store_name}</span>
        </div>
        <Banner tone="info">
          Creating, editing, or placing a purchase order does not increase on-hand stock. Stock moves only when goods are
          received.
        </Banner>
        {error || localError ? <Banner tone="error">{error || localError}</Banner> : null}

        <dl className="grid gap-2 rounded-xl border border-zinc-200 px-3 py-3 text-sm dark:border-zinc-700 sm:grid-cols-2">
          <div>
            <dt className="text-zinc-500">Supplier</dt>
            <dd className="font-medium">{order.supplier_name}</dd>
          </div>
          <div>
            <dt className="text-zinc-500">Expected</dt>
            <dd className="font-medium">{order.expected_at?.slice(0, 10) || "—"}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-zinc-500">Notes</dt>
            <dd className="font-medium">{order.notes || "—"}</dd>
          </div>
        </dl>

        <div className="space-y-2">
          <h3 className="text-sm font-semibold">Lines</h3>
          {order.lines.map((line) => (
            <div
              key={line.id}
              className="grid grid-cols-1 gap-2 rounded-xl border border-zinc-200 px-3 py-3 text-sm dark:border-zinc-700 sm:grid-cols-[1fr_6rem_6rem_7rem]"
            >
              <span className="font-medium">{line.name}</span>
              {canEditDraft(order) && canWrite ? (
                <Field label="Qty">
                  <input
                    className={control}
                    inputMode="numeric"
                    value={draftQty[line.id] ?? String(line.quantity_ordered)}
                    onChange={(event) => setDraftQty({ ...draftQty, [line.id]: event.target.value })}
                  />
                </Field>
              ) : (
                <span className="tabular-nums">Ord {line.quantity_ordered}</span>
              )}
              <span className="tabular-nums text-zinc-600">Rcv {line.quantity_received}</span>
              <span className="tabular-nums">{formatMoney(line.unit_cost_cents, currency)}</span>
            </div>
          ))}
        </div>

        <PurchaseOrderTotals currency={currency} serverTotalCents={order.total_cost_cents} />

        <div>
          <h3 className="mb-2 text-sm font-semibold">Timeline</h3>
          <PurchaseOrderTimeline order={order} />
        </div>

        {canPlace(order) && !canWrite ? null : null}
      </div>
    </Drawer>
  );
}
