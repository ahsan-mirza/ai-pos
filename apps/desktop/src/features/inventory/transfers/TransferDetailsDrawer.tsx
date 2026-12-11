import type { StockTransfer } from "@ai-pos/shared-types";
import { useState } from "react";
import { Banner, Drawer, Field, PrimaryButton, QuietButton, control } from "../ui";
import { TransferReceiptPanel } from "./TransferReceiptPanel";
import { TransferStatusBadge } from "./TransferStatusBadge";
import { TransferTimeline } from "./TransferTimeline";
import { buildShipPayload, canCancel, canReceive, canShip, lineCount, totalQuantity } from "./transferMetrics";

export function TransferDetailsDrawer({
  transfer,
  serialized,
  online,
  canWrite,
  busy,
  error,
  onClose,
  onShip,
  onReceive,
  onCancel,
}: {
  transfer: StockTransfer;
  serialized: boolean;
  online: boolean;
  canWrite: boolean;
  busy?: boolean;
  error?: string | null;
  onClose: () => void;
  onShip: (body: import("@ai-pos/shared-types").TransferShip) => Promise<void>;
  onReceive: () => Promise<void>;
  onCancel: () => Promise<void>;
}) {
  const [mode, setMode] = useState<"detail" | "receive">("detail");
  const [serialByLine, setSerialByLine] = useState<Record<string, string>>({});
  const [localError, setLocalError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const needsSerials = serialized && canShip(transfer) && transfer.lines.some((line) => line.is_serialized);

  async function ship() {
    if (!online || saving) return;
    if (needsSerials) {
      const missing = transfer.lines.filter(
        (line) => line.is_serialized && !(serialByLine[line.id] ?? "").trim(),
      );
      if (missing.length > 0) {
        setLocalError(`Enter serial or IMEI values for ${missing.map((line) => line.name).join(", ")}.`);
        return;
      }
    }
    setSaving(true);
    setLocalError(null);
    try {
      await onShip(buildShipPayload(transfer, serialByLine));
    } catch (caught) {
      setLocalError(caught instanceof Error ? caught.message : "Could not ship the transfer.");
    } finally {
      setSaving(false);
    }
  }

  if (mode === "receive") {
    return (
      <Drawer title={`Receive ${transfer.number}`} wide onClose={onClose}>
        <TransferReceiptPanel
          transfer={transfer}
          online={online}
          busy={busy || saving}
          onClose={() => setMode("detail")}
          onReceive={async () => {
            setSaving(true);
            try {
              await onReceive();
            } finally {
              setSaving(false);
            }
          }}
        />
      </Drawer>
    );
  }

  return (
    <Drawer
      title={transfer.number}
      wide
      onClose={onClose}
      footer={
        canWrite ? (
          <div className="flex flex-wrap justify-end gap-2">
            {canCancel(transfer) ? (
              <QuietButton disabled={!online || busy || saving} onClick={() => void onCancel()}>
                Cancel transfer
              </QuietButton>
            ) : null}
            {canShip(transfer) ? (
              <PrimaryButton disabled={!online || busy || saving} onClick={() => void ship()}>
                {saving ? "Shipping…" : "Ship from source"}
              </PrimaryButton>
            ) : null}
            {canReceive(transfer) ? (
              <PrimaryButton disabled={!online || busy || saving} onClick={() => setMode("receive")}>
                Receive…
              </PrimaryButton>
            ) : null}
          </div>
        ) : undefined
      }
    >
      <div className="space-y-5" data-transfers="details">
        <div className="flex flex-wrap items-center gap-2">
          <TransferStatusBadge status={transfer.status} />
          <span className="text-sm text-zinc-600 dark:text-zinc-300">
            {transfer.source_store_name} → {transfer.destination_store_name}
          </span>
        </div>
        {error ? <Banner tone="error">{error}</Banner> : null}
        {localError ? <Banner tone="error">{localError}</Banner> : null}
        {needsSerials ? (
          <Banner tone="info">Enter serial or IMEI IDs for serialized lines before shipping (comma-separated).</Banner>
        ) : null}

        <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-zinc-500">Items</dt>
            <dd className="font-medium">{lineCount(transfer)}</dd>
          </div>
          <div>
            <dt className="text-zinc-500">Total quantity</dt>
            <dd className="font-medium tabular-nums">{totalQuantity(transfer)}</dd>
          </div>
          {transfer.note ? (
            <div className="sm:col-span-2">
              <dt className="text-zinc-500">Note</dt>
              <dd className="font-medium">{transfer.note}</dd>
            </div>
          ) : null}
        </dl>

        <div>
          <h3 className="mb-2 text-sm font-semibold">Lines</h3>
          <ul className="divide-y divide-zinc-200 rounded-xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-700">
            {transfer.lines.map((line) => (
              <li key={line.id} className="space-y-2 px-3 py-2">
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate font-medium">
                    {line.name}{" "}
                    <span className="font-mono text-xs text-zinc-500">{line.sku}</span>
                  </span>
                  <span className="tabular-nums font-semibold">{line.quantity}</span>
                </div>
                {needsSerials && line.is_serialized ? (
                  <Field label={`Serials for ${line.name}`}>
                    <input
                      className={control}
                      aria-label={`Serials for ${line.name}`}
                      placeholder="serial1, serial2"
                      value={serialByLine[line.id] ?? ""}
                      onChange={(event) =>
                        setSerialByLine((current) => ({ ...current, [line.id]: event.target.value }))
                      }
                    />
                  </Field>
                ) : null}
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="mb-2 text-sm font-semibold">Timeline</h3>
          <TransferTimeline transfer={transfer} />
        </div>
      </div>
    </Drawer>
  );
}
