import { PriceChangePreview, type PricePreviewLine } from "../pricing/PriceChangePreview";
import type { PriceChangeDraftLine } from "./PriceAdjustmentEditor";
import { cents } from "../resource";

export function draftImpactLines(lines: readonly PriceChangeDraftLine[]): {
  preview: PricePreviewLine[];
  invalidCount: number;
} {
  const preview: PricePreviewLine[] = [];
  let invalidCount = 0;
  for (const line of lines) {
    const after = line.next.trim() ? cents(line.next) : null;
    const hasTier = Object.values(line.tiers).some((value) => (value ?? "").trim() !== "");
    if (after == null && !hasTier) {
      invalidCount += 1;
      continue;
    }
    preview.push({
      id: line.product_id,
      name: line.name,
      beforeCents: line.current,
      afterCents: after,
      detail: line.sku,
    });
  }
  return { preview, invalidCount };
}

export function PriceChangeImpactPreview({
  lines,
  currency,
}: {
  lines: readonly PriceChangeDraftLine[];
  currency: string;
}) {
  const { preview, invalidCount } = draftImpactLines(lines);
  if (preview.length === 0 && invalidCount === 0) return null;
  return (
    <div data-price-change-impact="preview" className="rounded-2xl border border-zinc-200 p-3 dark:border-zinc-800">
      <p className="mb-2 text-sm font-semibold text-zinc-800 dark:text-zinc-100">Impact preview</p>
      <PriceChangePreview lines={preview} currency={currency} invalidCount={invalidCount} />
    </div>
  );
}
