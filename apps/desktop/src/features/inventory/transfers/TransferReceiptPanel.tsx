import type { StockTransfer } from "@ai-pos/shared-types";
import { Banner, PrimaryButton, QuietButton } from "../ui";
import { TransferStatusBadge } from "./TransferStatusBadge";

/** Destination receiving confirm — posts through existing `/receive` (full receive only). */
export function TransferReceiptPanel({
  transfer,
  online,
  busy,
  onClose,
  onReceive,
}: {
  transfer: StockTransfer;
  online: boolean;
  busy?: boolean;
  onClose: () => void;
  onReceive: () => Promise<void>;
}) {
  return (
    <div className="space-y-4" data-transfers="receipt">
      <div className="flex flex-wrap items-center gap-2">
        <TransferStatusBadge status={transfer.status} />
        <span className="text-sm text-zinc-500">
          {transfer.source_store_code} → {transfer.destination_store_code}
        </span>
      </div>
      <Banner tone="info" dismissible={false}>
        Receiving posts destination stock through the existing transfer service. Partial receive is not supported by the
        API — this accepts the full in-transit quantity.
      </Banner>
      <ul className="divide-y divide-zinc-200 rounded-xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-700">
        {transfer.lines.map((line) => (
          <li key={line.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
            <span className="min-w-0 truncate font-medium">
              {line.name} <span className="font-mono text-xs text-zinc-500">{line.sku}</span>
            </span>
            <span className="tabular-nums font-semibold">{line.quantity}</span>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap justify-end gap-2">
        <QuietButton onClick={onClose} disabled={busy}>
          Back
        </QuietButton>
        <PrimaryButton disabled={!online || busy} onClick={() => void onReceive()}>
          {busy ? "Receiving…" : "Receive at destination"}
        </PrimaryButton>
      </div>
    </div>
  );
}
