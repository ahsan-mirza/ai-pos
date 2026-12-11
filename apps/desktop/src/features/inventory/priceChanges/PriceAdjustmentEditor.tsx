import { PRICE_TIER_LABELS, type PriceTier } from "@ai-pos/shared-types";
import { Trash2 } from "lucide-react";
import { money } from "../resource";
import { Field, control } from "../ui";

const FORM_TIERS: PriceTier[] = ["TIER_1", "TIER_2", "DISTRIBUTOR"];

export interface PriceChangeDraftLine {
  product_id: string;
  name: string;
  sku: string;
  current: number;
  next: string;
  tiers: Partial<Record<PriceTier, string>>;
}

/** Per-line absolute retail + optional wholesale tier cents (not percentage modes). */
export function PriceAdjustmentEditor({
  lines,
  onChange,
  showTiers = true,
}: {
  lines: readonly PriceChangeDraftLine[];
  onChange: (lines: PriceChangeDraftLine[]) => void;
  showTiers?: boolean;
}) {
  function patch(index: number, part: Partial<PriceChangeDraftLine>) {
    onChange(lines.map((line, at) => (at === index ? { ...line, ...part } : line)));
  }

  if (lines.length === 0) {
    return <p className="text-sm text-zinc-500">Add products to set new retail or tier prices.</p>;
  }

  return (
    <div className="space-y-3" data-price-change-adjust="lines">
      {lines.map((line, index) => (
        <div key={line.product_id} className="rounded-2xl border border-zinc-200 p-3 dark:border-zinc-800">
          <div className="mb-3 flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate font-semibold text-zinc-900 dark:text-zinc-50">{line.name}</p>
              <p className="font-mono text-xs text-zinc-500">
                {line.sku} · Now {money(line.current)}
              </p>
            </div>
            <button
              type="button"
              aria-label={`Remove ${line.name}`}
              className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10"
              onClick={() => onChange(lines.filter((_, at) => at !== index))}
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="New retail">
              <input
                className={control}
                inputMode="decimal"
                aria-label={`New retail for ${line.name}`}
                value={line.next}
                placeholder="—"
                onChange={(event) => patch(index, { next: event.target.value.replace(/[^\d.]/g, "") })}
              />
            </Field>
            {showTiers
              ? FORM_TIERS.map((tier) => (
                  <Field key={tier} label={PRICE_TIER_LABELS[tier]}>
                    <input
                      className={control}
                      inputMode="decimal"
                      aria-label={`${PRICE_TIER_LABELS[tier]} for ${line.name}`}
                      value={line.tiers[tier] ?? ""}
                      placeholder="—"
                      onChange={(event) =>
                        patch(index, {
                          tiers: { ...line.tiers, [tier]: event.target.value.replace(/[^\d.]/g, "") },
                        })
                      }
                    />
                  </Field>
                ))
              : null}
          </div>
        </div>
      ))}
    </div>
  );
}
