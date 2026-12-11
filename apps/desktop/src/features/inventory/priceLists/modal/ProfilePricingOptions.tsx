import { Check } from "lucide-react";
import type { ProfilePriceListGuidance } from "./priceListProfile";

export function ProfilePricingOptions({ guidance }: { guidance: ProfilePriceListGuidance | null }) {
  if (!guidance) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100">
        Business profile is unavailable. Price-list fields stay limited to the canonical API — no cross-profile options
        are shown.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-orange-200 bg-orange-50 px-3 py-3 text-sm text-orange-950 dark:border-orange-500/30 dark:bg-orange-500/10 dark:text-orange-100">
        <p className="font-semibold">{guidance.shortLabel} – Tips</p>
        <ul className="mt-2 list-disc space-y-1 ps-5 text-xs sm:text-sm">
          {guidance.tips.map((tip) => (
            <li key={tip}>{tip}</li>
          ))}
        </ul>
      </div>
      <div className="rounded-xl border border-violet-200 bg-violet-50 px-3 py-3 text-sm text-violet-950 dark:border-violet-500/30 dark:bg-violet-500/10 dark:text-violet-100">
        <p className="font-semibold">{guidance.shortLabel} features</p>
        <ul className="mt-2 space-y-1.5">
          {guidance.features.map((feature) => (
            <li key={feature} className="flex items-start gap-2 text-xs sm:text-sm">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              <span>{feature}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
