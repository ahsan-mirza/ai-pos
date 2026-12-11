import { formatDateTime } from "@ai-pos/ui";
import type { MovementRow } from "../api";
import { Banner, Drawer, QuietButton } from "../ui";
import { AdjustmentAuditTimeline } from "./AdjustmentAuditTimeline";
import { AdjustmentDirectionBadge } from "./AdjustmentDirectionBadge";
import { AdjustmentStatusBadge } from "./AdjustmentStatusBadge";
import { quantityLabel, reasonLabel, shortReference } from "./adjustmentMetrics";

export function AdjustmentDetailsDrawer({
  row,
  onClose,
}: {
  row: MovementRow;
  onClose: () => void;
}) {
  return (
    <Drawer
      title={shortReference(row.reference_id)}
      onClose={onClose}
      footer={
        <div className="flex justify-end">
          <QuietButton onClick={onClose}>Close</QuietButton>
        </div>
      }
    >
      <div className="space-y-4">
        <Banner tone="info">
          Posted adjustments are ledger movements. They are not deleted or force-reversed from this screen; use an
          authorized compensating adjustment when a correction is required.
        </Banner>
        <div className="flex flex-wrap items-center gap-2">
          <AdjustmentDirectionBadge quantity={row.quantity} />
          <AdjustmentStatusBadge status="posted" />
        </div>
        <dl className="space-y-2 rounded-xl border border-zinc-200 px-3 py-3 text-sm dark:border-zinc-700">
          <div className="flex justify-between gap-3">
            <dt className="text-zinc-500">Item</dt>
            <dd className="max-w-[14rem] truncate font-medium">
              {row.sku} · {row.product_name}
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-zinc-500">Quantity</dt>
            <dd className="font-medium tabular-nums">{quantityLabel(row.quantity)}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-zinc-500">On hand after</dt>
            <dd className="font-medium tabular-nums">{row.quantity_after}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-zinc-500">Reason</dt>
            <dd className="max-w-[14rem] text-end font-medium">{reasonLabel(row.reason_code)}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-zinc-500">Done by</dt>
            <dd className="font-medium">{row.user_name ?? "—"}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-zinc-500">When</dt>
            <dd className="font-medium">{formatDateTime(row.created_at)}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-zinc-500">Branch</dt>
            <dd className="font-medium">{row.store_code || "—"}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-zinc-500">Movement id</dt>
            <dd className="max-w-[12rem] truncate font-mono text-xs">{row.id}</dd>
          </div>
        </dl>
        <div>
          <h3 className="mb-2 text-sm font-semibold text-zinc-800 dark:text-zinc-100">Audit</h3>
          <AdjustmentAuditTimeline row={row} />
        </div>
      </div>
    </Drawer>
  );
}
