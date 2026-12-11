import type { ReplenishmentSuggestion } from "@ai-pos/shared-types";
import { formatMoney } from "@ai-pos/shared-types";
import { Banner, Drawer, PrimaryButton, QuietButton } from "../ui";
import { ReplenishmentStatusBadge } from "./ReplenishmentStatusBadge";
import { needQuantity, sourceLabel } from "./replenishmentMetrics";

export function ReplenishmentDetailsDrawer({
  row,
  currency,
  online,
  canWrite,
  busy,
  onClose,
  onAccept,
  onDismiss,
}: {
  row: ReplenishmentSuggestion;
  currency: string;
  online: boolean;
  canWrite: boolean;
  busy?: boolean;
  onClose: () => void;
  onAccept: () => Promise<void>;
  onDismiss: () => Promise<void>;
}) {
  return (
    <Drawer
      title={row.product_name}
      wide
      onClose={onClose}
      footer={
        canWrite && row.status === "PENDING" ? (
          <div className="flex flex-wrap justify-end gap-2">
            <QuietButton disabled={!online || busy} onClick={() => void onDismiss()}>
              Dismiss
            </QuietButton>
            <PrimaryButton disabled={!online || busy} onClick={() => void onAccept()}>
              Create order
            </PrimaryButton>
          </div>
        ) : undefined
      }
    >
      <div className="space-y-4" data-replenishment="details">
        <div className="flex flex-wrap items-center gap-2">
          <ReplenishmentStatusBadge row={row} />
          <span className="font-mono text-xs text-zinc-500">{row.sku}</span>
        </div>
        <Banner tone="info" dismissible={false}>
          Suggestions use the canonical forecast. Accepting creates draft POs or transfer requests — not stock movements.
        </Banner>
        <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-zinc-500">On hand</dt>
            <dd className="font-medium tabular-nums">{row.on_hand}</dd>
          </div>
          <div>
            <dt className="text-zinc-500">On order</dt>
            <dd className="font-medium tabular-nums">{row.on_order}</dd>
          </div>
          <div>
            <dt className="text-zinc-500">Daily rate</dt>
            <dd className="font-medium tabular-nums">{row.daily_rate.toFixed(2)}</dd>
          </div>
          <div>
            <dt className="text-zinc-500">Lead time</dt>
            <dd className="font-medium">{row.lead_time_days} days</dd>
          </div>
          <div>
            <dt className="text-zinc-500">Forecast + safety (need)</dt>
            <dd className="font-medium tabular-nums">{needQuantity(row)}</dd>
          </div>
          <div>
            <dt className="text-zinc-500">Suggested qty</dt>
            <dd className="font-medium tabular-nums">{row.suggested_qty}</dd>
          </div>
          <div>
            <dt className="text-zinc-500">Source</dt>
            <dd className="font-medium">{sourceLabel(row)}</dd>
          </div>
          <div>
            <dt className="text-zinc-500">Unit cost</dt>
            <dd className="font-medium tabular-nums">
              {row.unit_cost_cents > 0 ? formatMoney(row.unit_cost_cents, currency) : "—"}
            </dd>
          </div>
          {row.forecast_method_label ? (
            <div className="sm:col-span-2">
              <dt className="text-zinc-500">Forecast model</dt>
              <dd className="font-medium">{row.forecast_method_label}</dd>
            </div>
          ) : null}
          {row.seasonal_note ? (
            <div className="sm:col-span-2">
              <dt className="text-zinc-500">Seasonal</dt>
              <dd className="font-medium">{row.seasonal_note}</dd>
            </div>
          ) : null}
          {row.terms_note ? (
            <div className="sm:col-span-2">
              <dt className="text-zinc-500">Supplier terms</dt>
              <dd className="font-medium">{row.terms_note}</dd>
            </div>
          ) : null}
          {row.purchase_order_id ? (
            <div className="sm:col-span-2">
              <dt className="text-zinc-500">Purchase order</dt>
              <dd className="font-mono text-xs">{row.purchase_order_id}</dd>
            </div>
          ) : null}
          {row.transfer_id ? (
            <div className="sm:col-span-2">
              <dt className="text-zinc-500">Transfer</dt>
              <dd className="font-mono text-xs">{row.transfer_id}</dd>
            </div>
          ) : null}
        </dl>
      </div>
    </Drawer>
  );
}
