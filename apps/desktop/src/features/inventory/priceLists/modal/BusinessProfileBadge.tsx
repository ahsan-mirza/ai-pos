import { Building2, Shirt, ShoppingBasket, Tags, UtensilsCrossed, WashingMachine } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ProfilePriceListGuidance } from "./priceListProfile";

const ICONS: Record<string, LucideIcon> = {
  restaurant: UtensilsCrossed,
  cafe: UtensilsCrossed,
  quick_service: UtensilsCrossed,
  grocery: ShoppingBasket,
  pharmacy: ShoppingBasket,
  electronics_wholesale: Building2,
  wholesale_retail: Building2,
  retail_fashion: Shirt,
  laundry: WashingMachine,
};

export function BusinessProfileBadge({ guidance }: { guidance: ProfilePriceListGuidance }) {
  const Icon = ICONS[guidance.profile] ?? Tags;
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2 rounded-xl bg-violet-50 px-3 py-2 text-sm text-violet-900 dark:bg-violet-500/15 dark:text-violet-200">
      <span className="inline-flex h-8 items-center gap-1.5 rounded-full bg-white px-2.5 text-xs font-semibold text-violet-800 ring-1 ring-violet-200 dark:bg-violet-950 dark:text-violet-100 dark:ring-violet-500/40">
        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        {guidance.label}
      </span>
      <span className="min-w-0 flex-1 text-xs sm:text-sm">{guidance.contextLine}</span>
    </div>
  );
}
