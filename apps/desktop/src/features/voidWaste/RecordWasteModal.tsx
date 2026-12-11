import type { AdjustmentReason } from "@ai-pos/shared-types";
import { X } from "lucide-react";
import { useEffect, useId, useState } from "react";
import type { ProductRow } from "../inventory/api";
import { WasteItemSelector } from "./WasteItemSelector";
import { WasteQuantityEditor } from "./WasteQuantityEditor";
import { WasteReasonSelector } from "./WasteReasonSelector";
import { searchWasteProducts, validateWasteDraft } from "./voidWasteApi";

export function RecordWasteModal({
  storeId,
  online,
  busy,
  onClose,
  onSubmit,
}: {
  storeId: string;
  online: boolean;
  busy?: boolean;
  onClose: () => void;
  onSubmit: (input: {
    productId: string;
    productLabel: string;
    quantity: number;
    reason: AdjustmentReason;
    note: string;
  }) => Promise<void>;
}) {
  const titleId = useId();
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<ProductRow[]>([]);
  const [productId, setProductId] = useState("");
  const [productLabel, setProductLabel] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [reason, setReason] = useState<AdjustmentReason>("SPOILAGE");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    if (query.trim().length < 1 || productId) {
      setHits([]);
      return;
    }
    const handle = window.setTimeout(() => {
      void searchWasteProducts(query, storeId)
        .then(setHits)
        .catch(() => setHits([]));
    }, 200);
    return () => window.clearTimeout(handle);
  }, [productId, query, storeId]);

  return (
    <div className="modal-backdrop" role="presentation">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="modal-card flex max-h-[90vh] w-full max-w-lg flex-col"
      >
        <div className="flex items-start justify-between gap-3 border-b border-zinc-200 px-1 pb-3 dark:border-zinc-800">
          <div>
            <h2 id={titleId} className="text-lg font-semibold">
              Record Waste
            </h2>
            <p className="mt-0.5 text-sm text-zinc-500">Posts through the existing stock adjustment ledger.</p>
          </div>
          <button type="button" aria-label="Close" className="modal-close" onClick={onClose}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div className="custom-scrollbar min-h-0 flex-1 space-y-3 overflow-y-auto py-3">
          <WasteItemSelector
            query={query}
            selectedLabel={productLabel}
            hits={hits}
            onQueryChange={(value) => {
              setProductId("");
              setProductLabel("");
              setQuery(value);
            }}
            onPick={(product) => {
              setProductId(product.id);
              setProductLabel(`${product.name}${product.sku ? ` · ${product.sku}` : ""}`);
              setQuery("");
              setHits([]);
            }}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <WasteQuantityEditor value={quantity} onChange={setQuantity} />
            <WasteReasonSelector value={reason} onChange={setReason} />
          </div>
          <label className="block text-sm font-medium text-zinc-800 dark:text-zinc-100">
            Note
            <textarea
              className="mt-1.5 min-h-[5.5rem] w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/30 dark:border-zinc-700 dark:bg-zinc-900"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="What was wasted and why"
            />
          </label>
          {error ? <p className="text-sm text-rose-600 dark:text-rose-300">{error}</p> : null}
          {!online ? <p className="text-sm text-amber-700 dark:text-amber-200">A live connection is required to post waste.</p> : null}
        </div>
        <div className="flex justify-end gap-2 border-t border-zinc-200 pt-3 dark:border-zinc-800">
          <button type="button" className="modal-cancel" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="box-border inline-flex h-11 items-center justify-center rounded-full bg-primary px-6 text-sm font-medium text-white disabled:opacity-40"
            disabled={busy || !online}
            onClick={() => {
              const problem = validateWasteDraft({ productId, quantity, reason, note });
              if (problem) {
                setError(problem);
                return;
              }
              setError(null);
              void onSubmit({
                productId,
                productLabel,
                quantity: Number(quantity),
                reason,
                note: note.trim(),
              });
            }}
          >
            {busy ? "Saving…" : "Record waste"}
          </button>
        </div>
      </div>
    </div>
  );
}
