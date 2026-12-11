import {
  isBusinessProfile,
  profileSpec,
  type BusinessProfile,
  type PriceListScope,
} from "@ai-pos/shared-types";

export type PriceListModalStep = "details" | "applicability" | "items" | "review";

export const PRICE_LIST_STEPS: { id: PriceListModalStep; label: string; blurb: string }[] = [
  { id: "details", label: "Basic details", blurb: "Set the name, priority and validity of this price list." },
  { id: "applicability", label: "Applicability", blurb: "Choose who or which branch this list applies to." },
  { id: "items", label: "Items & Pricing", blurb: "Assign products and list prices or discounts." },
  { id: "review", label: "Review & Save", blurb: "Confirm scope, validity and items before saving." },
];

export interface ProfilePriceListGuidance {
  profile: BusinessProfile;
  label: string;
  shortLabel: string;
  contextLine: string;
  tips: string[];
  features: string[];
  /** Scopes that make sense for this profile; always a subset of canonical scopes. */
  preferredScopes: PriceListScope[];
  showMinQty: boolean;
  portionsNote: string | null;
}

/** Guidance for the active tenant profile only. Returns null when the profile is unknown. */
export function profilePriceListGuidance(profile: string | null | undefined): ProfilePriceListGuidance | null {
  if (!profile || !isBusinessProfile(profile)) return null;
  const spec = profileSpec(profile);
  const base = {
    profile,
    label: spec.label,
    shortLabel: spec.shortLabel,
  };

  switch (profile) {
    case "restaurant":
    case "cafe":
      return {
        ...base,
        contextLine: `Fields and options are tailored for ${spec.label} (menu items and portions).`,
        tips: [
          "Apply lists to menu items; portion prices stay on the menu product, not as separate list lines.",
          "Use a validity window for limited-time offers.",
          "Customer-group lists work for VIPs and corporate accounts when groups exist.",
        ],
        features: ["Menu items & portions", "Time-based validity windows", "Apply by branch or customer group"],
        preferredScopes: ["global", "store", "group", "customer"],
        showMinQty: false,
        portionsNote: "List lines price the product. Portion prices remain on the menu item.",
      };
    case "quick_service":
      return {
        ...base,
        contextLine: `Fields and options are tailored for ${spec.label} (menu items and combos as catalogue products).`,
        tips: [
          "Price lists attach to catalogue products (menu and combo SKUs where present).",
          "Use branch scope for outlet-specific promotions.",
        ],
        features: ["Menu catalogue products", "Branch or customer-group eligibility", "Validity windows"],
        preferredScopes: ["global", "store", "group", "customer"],
        showMinQty: false,
        portionsNote: null,
      };
    case "grocery":
      return {
        ...base,
        contextLine: `Fields and options are tailored for ${spec.label} (products and quantity breaks where supported).`,
        tips: [
          "Assign products by search; weighted/PLU selling stays on the product record.",
          "Use minimum quantity on a line for bulk breaks when needed.",
        ],
        features: ["Product assignment", "Min-qty / volume-ready lines", "Branch or customer-group eligibility"],
        preferredScopes: ["global", "store", "group", "customer"],
        showMinQty: true,
        portionsNote: null,
      };
    case "electronics_wholesale":
    case "wholesale_retail":
      return {
        ...base,
        contextLine: `Fields and options are tailored for ${spec.label} (products, groups and quantity breaks).`,
        tips: [
          "Customer-group and one-customer scopes suit dealer contracts.",
          "Use fixed list prices or percent-off lines; min qty supports bulk.",
        ],
        features: ["Customer groups & contracts", "Min-qty lines", "Branch or business-wide lists"],
        preferredScopes: ["group", "customer", "store", "global"],
        showMinQty: true,
        portionsNote: null,
      };
    case "retail_fashion":
      return {
        ...base,
        contextLine: `Fields and options are tailored for ${spec.label} (catalogue products; variants stay on the product).`,
        tips: [
          "Assign catalogue products; size/colour variants remain on the product matrix.",
          "Use validity windows for seasonal promotions.",
        ],
        features: ["Catalogue products", "Seasonal validity", "Branch or group eligibility"],
        preferredScopes: ["global", "store", "group", "customer"],
        showMinQty: false,
        portionsNote: null,
      };
    case "laundry":
      return {
        ...base,
        contextLine: `Fields and options are tailored for ${spec.label} (services as catalogue products).`,
        tips: [
          "Assign service products from the catalogue.",
          "Customer or group scopes suit contract accounts.",
        ],
        features: ["Service catalogue products", "Customer / group eligibility", "Validity windows"],
        preferredScopes: ["global", "store", "group", "customer"],
        showMinQty: false,
        portionsNote: null,
      };
    case "pharmacy":
      return {
        ...base,
        contextLine: `Fields and options are tailored for ${spec.label} (catalogue products and branch scope).`,
        tips: ["Assign products from the pharmacy catalogue.", "Prefer branch scope when lists differ by outlet."],
        features: ["Catalogue products", "Branch eligibility", "Validity windows"],
        preferredScopes: ["global", "store", "group", "customer"],
        showMinQty: true,
        portionsNote: null,
      };
    default:
      return null;
  }
}

export function stepIndex(step: PriceListModalStep): number {
  return PRICE_LIST_STEPS.findIndex((item) => item.id === step);
}
