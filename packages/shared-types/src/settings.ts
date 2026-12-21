import type { PosPolicy } from "./posPolicy.js";

export const SUPPORTED_CURRENCIES = ["USD", "EUR", "GBP", "AED", "SAR", "QAR", "PKR", "INR", "CNY"] as const;
export type CurrencyCode = (typeof SUPPORTED_CURRENCIES)[number];

export const CURRENCY_NAMES: Record<CurrencyCode, string> = {
  USD: "US dollar",
  EUR: "Euro",
  GBP: "British pound",
  AED: "UAE dirham",
  SAR: "Saudi riyal",
  QAR: "Qatari riyal",
  PKR: "Pakistani rupee",
  INR: "Indian rupee",
  CNY: "Chinese yuan",
};

export const CURRENCY_REGIONS: Record<CurrencyCode, string> = {
  USD: "United States",
  EUR: "Euro area",
  GBP: "United Kingdom",
  AED: "United Arab Emirates",
  SAR: "Saudi Arabia",
  QAR: "Qatar",
  PKR: "Pakistan",
  INR: "India",
  CNY: "China",
};

/** Printed slip language. "store" follows the business country, not the cashier's screen. */
export type ReceiptLanguage = "store" | "en" | "ar";

/** Receipt branding (PUT /api/v1/settings/receipt). TRN, address and phone come from elsewhere. */
export interface ReceiptSettings {
  /** Black-and-white PNG data URL, at most 64 KB and 576 x 320 pixels. */
  logo_png: string | null;
  /** Missing on slips saved before this field existed: treat those as "store". */
  language?: ReceiptLanguage;
  /** Trade / display name on the slip. Overrides the tax legal name when set. */
  business_name?: string | null;
  /** Arabic or Urdu display name on the slip (RTL). */
  business_name_ar?: string | null;
  header_text: string | null;
  header_text_ar: string | null;
  footer_text: string | null;
  footer_text_ar: string | null;
  email: string | null;
  website: string | null;
}

export interface ReceiptStore {
  id: string;
  name: string;
  address: string | null;
  phone: string | null;
}

/** GET /api/v1/settings/receipt?store_id=: the branding plus that branch's contact lines. */
export interface ReceiptProfile {
  settings: ReceiptSettings;
  store: ReceiptStore | null;
  /** ISO country of the business. "Follow store preference" uses it; a missing value prints English. */
  country?: string | null;
}

export interface BusinessSettings {
  currency: CurrencyCode;
  /** Canonical tenant store code used at sign-in. */
  store_code?: string;
  /** ISO country recorded at signup. Null when the store was created before this was stored. */
  country?: string | null;
  /** City or area of the business. */
  location?: string | null;
  /** IANA timezone for business-day reports. Every branch uses it. */
  timezone?: string;
  supported_currencies: CurrencyCode[];
  updated_at: string;
  updated_by_name: string | null;
  vat_registered?: boolean;
  trn?: string | null;
  legal_name?: string | null;
  legal_name_ar?: string | null;
  prices_include_vat?: boolean;
  standard_rate_bps?: number;
  /** Admin portal accent as "#RRGGBB"; null keeps the brand default. */
  primary_color?: string | null;
  business_profile?: string;
  /** Effective, switched-on capabilities (see capabilities.ts). */
  capabilities?: string[];
  /** Selected for this business but not built yet ("Coming soon"). */
  planned_capabilities?: string[];
  /** Bumps when business settings change. Registers ignore an older revision. */
  entitlement_revision?: number;
  /** Module keys granted by a verified add-on subscription. */
  purchased_capabilities?: string[];
  /** Paid modules stay usable offline until this moment. */
  entitlement_until?: string | null;
  /** Pro AI plan modules while a promotional trial is inside its window. Not paid add-ons. */
  promotional_capabilities?: string[];
  promotional_until?: string | null;
  /** False while the subscription payment is unverified, rejected, expired, or suspended. */
  subscription_operational?: boolean;
  /** Capabilities the Windows register implements. Admin-only modules are omitted. */
  register_capabilities?: string[];
  /** False until a business-wide admin finishes the onboarding wizard. */
  onboarded?: boolean;
  /** A self-service store before Go live: sample items and practice sales, cleared by Go live. */
  practice_mode?: boolean;
  /** Live, and e-invoicing has no production credential. Practice stamps were removed at Go live. */
  tax_portal_pending?: boolean;
  /** Whose invoicing rules apply; see taxAuthority.ts. */
  tax_authority?: TaxAuthority;
  /** Configuration of the optional modules (expiry alerts, scale labels, service charge, kitchen timers). */
  module_settings?: ModuleSettings;
  /** Till rules: discount reasons and limits, gift cards, the returns policy. */
  pos_policy?: PosPolicy;
}

export interface EmbeddedBarcodeSettings {
  /** Two-digit EAN-13 prefixes a scale prints, e.g. "20".."29". */
  prefixes: string[];
  /** "weight": the label carries grams; "price": it carries the line price in cents. */
  mode: "weight" | "price";
  plu_length: number;
}

export interface ServiceChargeSettings {
  service_charge_bps: number;
  service_charge_taxable: boolean;
  dine_in_only: boolean;
  min_covers: number;
  tip_presets_bps: number[];
}

export interface BagSettings {
  /** Off until an administrator turns it on. The till never adds a bag by itself. */
  enabled: boolean;
  fee_cents: number;
  tax_category: "STANDARD" | "ZERO" | "EXEMPT";
}

export interface DepartmentKey {
  category_id: string;
  label: string;
}

export interface ModuleSettings {
  fefo: { alert_days: number };
  weighed_items: { embedded_barcodes: EmbeddedBarcodeSettings };
  tips_service_charge: ServiceChargeSettings;
  kds: { warn_minutes: number; late_minutes: number };
  repairs: RepairSettings;
  bags: BagSettings;
  department_keys: { keys: DepartmentKey[] };
}

export interface RepairSettings {
  /** Our guarantee on an invoiced repair's parts and labour (0 = none). */
  warranty_days: number;
  approval_link_hours: number;
  /** Suggested intake deposit, basis points of the estimate. */
  deposit_bps: number;
  /** Printed on the job card the customer signs. */
  terms: string;
}

export const DEFAULT_MODULE_SETTINGS: ModuleSettings = {
  fefo: { alert_days: 14 },
  weighed_items: {
    embedded_barcodes: { prefixes: ["20", "21", "22", "23", "24", "25", "26", "27", "28", "29"], mode: "weight", plu_length: 5 },
  },
  tips_service_charge: {
    service_charge_bps: 0,
    service_charge_taxable: true,
    dine_in_only: true,
    min_covers: 0,
    tip_presets_bps: [1000, 1500, 2000],
  },
  kds: { warn_minutes: 8, late_minutes: 15 },
  repairs: {
    warranty_days: 90,
    approval_link_hours: 72,
    deposit_bps: 0,
    terms:
      "We are not responsible for data loss; back up your device before repair. Devices not collected within 90 days of the ready message may be disposed of. Repairs carry the warranty shown on the invoice.",
  },
  bags: { enabled: false, fee_cents: 0, tax_category: "STANDARD" },
  department_keys: { keys: [] },
};

export interface ExpiringStockRow {
  batch_item_id: string;
  batch_number: string;
  product_id: string;
  product_name: string;
  sku: string;
  store_id: string;
  store_code: string;
  expiry_date: string;
  /** Negative once expired. */
  days_left: number;
  quantity_remaining: number;
  unit_cost_cents: number;
  value_cents: number;
  expired: boolean;
}

export type TaxAuthority = "fta" | "zatca";

export interface TaxSettingsUpdate {
  vat_registered: boolean;
  trn: string | null;
  legal_name: string | null;
  legal_name_ar: string | null;
  prices_include_vat: boolean;
  standard_rate_bps: number;
  tax_authority: TaxAuthority;
  /** ISO country. The tax authority and starting rate follow it. */
  country?: string | null;
  /** City or area. */
  location?: string | null;
  /** Optional optimistic lock. When set, must match the revision the caller read. */
  expected_revision?: number | null;
}

export function isSupportedCurrency(value: string): value is CurrencyCode {
  return (SUPPORTED_CURRENCIES as readonly string[]).includes(value);
}

function sameMembers(left: readonly string[] | undefined, right: readonly string[] | undefined): boolean {
  if ((left?.length ?? 0) !== (right?.length ?? 0)) return false;
  const rightItems = new Set(right ?? []);
  return (left ?? []).every((item) => rightItems.has(item));
}

/**
 * True when a settings response should replace the one already on screen.
 * An older entitlement revision, or the same revision with an older timestamp, is ignored so a
 * settings poll that started before a save cannot put the previous modules back.
 */
/** Client-side check for the tenant identity form. The API repeats it and is the authority. */
export function businessIdentityError(input: { legalName: string; legalNameAr: string; location: string }): string | null {
  const legal = input.legalName.trim();
  if (legal === "") return "Enter the legal name.";
  if (legal.length > 160) return "Legal name must be 160 characters or fewer.";
  if (input.legalNameAr.trim().length > 160) return "Arabic legal name must be 160 characters or fewer.";
  if (input.location.trim().length > 120) return "Location must be 120 characters or fewer.";
  return null;
}

export function acceptBusinessSettings(current: BusinessSettings, next: BusinessSettings): boolean {
  // The portal cache is one slot. A different sign-in code is a different business, not an older poll.
  if (current.store_code && next.store_code && current.store_code !== next.store_code) return true;
  const nextRevision = next.entitlement_revision;
  const currentRevision = current.entitlement_revision;
  if (typeof nextRevision === "number" && typeof currentRevision === "number" && nextRevision !== currentRevision) {
    return nextRevision > currentRevision;
  }
  if (next.updated_at < current.updated_at) return false;
  if (next.updated_at > current.updated_at) return true;
  return (
    current.currency !== next.currency ||
    current.trn !== next.trn ||
    current.country !== next.country ||
    current.business_profile !== next.business_profile ||
    current.primary_color !== next.primary_color ||
    !sameMembers(current.capabilities, next.capabilities) ||
    !sameMembers(current.planned_capabilities, next.planned_capabilities) ||
    !sameMembers(current.purchased_capabilities, next.purchased_capabilities)
  );
}
