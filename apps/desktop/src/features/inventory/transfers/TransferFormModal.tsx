import type { TransferCreate } from "@ai-pos/shared-types";
import { useState, type FormEvent } from "react";
import { blankLine, transferLines, type DraftLine } from "../documentLines";
import type { StoreRow } from "../api";
import { Banner, Drawer, Field, PrimaryButton, QuietButton, control } from "../ui";
import { TransferLineEditor } from "./TransferLineEditor";
import { TransferLocationSelector } from "./TransferLocationSelector";
import { TransferStockPreview } from "./TransferStockPreview";

function nextKey(): string {
  return globalThis.crypto?.randomUUID?.() ?? `line-${Date.now()}`;
}

export function TransferFormModal({
  stores,
  defaultSourceId,
  online,
  itemLabel,
  onClose,
  onSave,
}: {
  stores: readonly StoreRow[];
  defaultSourceId: string;
  online: boolean;
  itemLabel: string;
  onClose: () => void;
  onSave: (body: TransferCreate) => Promise<void>;
}) {
  const [source, setSource] = useState(defaultSourceId);
  const [destination, setDestination] = useState("");
  const [note, setNote] = useState("");
  const [lines, setLines] = useState<DraftLine[]>(() => [blankLine(nextKey())]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const sourceStore = stores.find((store) => store.id === source);
  const destinationStore = stores.find((store) => store.id === destination);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!online || busy) return;
    const payload = transferLines(source, destination, lines);
    if ("error" in payload) {
      setError(payload.error);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onSave({
        source_store_id: source,
        destination_store_id: destination,
        note: note.trim() || undefined,
        lines: payload.lines,
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not request the transfer.");
      setBusy(false);
      return;
    }
    setBusy(false);
  }

  return (
    <Drawer
      title="New Transfer"
      wide
      onClose={onClose}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <QuietButton onClick={onClose} disabled={busy}>
            Cancel
          </QuietButton>
          <PrimaryButton type="submit" form="transfer-form" disabled={busy || !online}>
            {busy ? "Requesting…" : "Request transfer"}
          </PrimaryButton>
        </div>
      }
    >
      <form id="transfer-form" className="space-y-5" onSubmit={(event) => void save(event)} data-transfers="form">
        <p className="text-sm text-zinc-500">
          Creating a transfer reserves source stock. Quantity leaves on ship and arrives only on receive — not before.
        </p>
        {!online ? <Banner tone="info">Transfers need a live connection.</Banner> : null}
        {error ? <Banner tone="error">{error}</Banner> : null}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <TransferLocationSelector
            label="From (source)"
            value={source}
            stores={stores}
            excludeId={destination || undefined}
            onChange={setSource}
          />
          <TransferLocationSelector
            label="To (destination)"
            value={destination}
            stores={stores}
            excludeId={source || undefined}
            onChange={setDestination}
          />
        </div>

        <Field label="Note (optional)">
          <input className={control} value={note} maxLength={255} onChange={(event) => setNote(event.target.value)} />
        </Field>

        <TransferLineEditor
          lines={lines}
          onChange={setLines}
          sourceStoreId={source || null}
          online={online}
          itemLabel={itemLabel}
        />

        <TransferStockPreview
          sourceLabel={sourceStore?.name ?? ""}
          destinationLabel={destinationStore?.name ?? ""}
          lines={lines}
        />
      </form>
    </Drawer>
  );
}
