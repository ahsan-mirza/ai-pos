import { isSupportedCurrency } from "@ai-pos/shared-types";

export type SettingsGroup = "business" | "system";
export type SettingsScope = "business" | "branch" | "register";

export interface SettingsRoute {
  id: string;
  /** Full name. Used by the page title, search, and screen readers. */
  label: string;
  /** Short name shown in the settings sidebar. */
  short: string;
  description: string;
  group: SettingsGroup;
  scope: SettingsScope;
  /** Business Pro owns the edit. The register shows the current value. */
  managed: boolean;
  keywords: string[];
  /** Limit to these business profiles. */
  profiles?: string[];
  /** Shown only when this register can edit staff. */
  staff?: boolean;
  /** Shown only when this sign-in can read reports. */
  reports?: boolean;
}

const RAIL_KEY = "ai-pos.pos-settings-rail";

export function readSettingsRail(): boolean | null {
  try {
    const value = localStorage.getItem(RAIL_KEY);
    if (value === "collapsed") return true;
    if (value === "expanded") return false;
  } catch {
    /* Storage can be blocked. The sidebar still opens expanded. */
  }
  return null;
}

export function storeSettingsRail(collapsed: boolean): void {
  try {
    localStorage.setItem(RAIL_KEY, collapsed ? "collapsed" : "expanded");
  } catch {
    /* The choice still applies until the page is reloaded. */
  }
}

export const SETTINGS_ROUTES: readonly SettingsRoute[] = [
  { id: "overview", label: "Settings overview", short: "Overview", description: "Business operations and this register.", group: "business", scope: "business", managed: false, keywords: ["home"] },
  { id: "business-profile", label: "Business profile", short: "Business", description: "Legal name, country, and location. Business type stays with the platform.", group: "business", scope: "business", managed: false, keywords: ["legal", "address", "logo", "hours", "contact"] },
  { id: "currency", label: "Finance & currency", short: "Finance", description: "Business currency, exchange rates, and conversion settings.", group: "business", scope: "business", managed: false, keywords: ["exchange", "rate", "money", "decimal"] },
  { id: "tax", label: "Tax & invoicing", short: "Tax & invoices", description: "Tax registration, tax-inclusive pricing and invoice settings.", group: "business", scope: "business", managed: false, keywords: ["vat", "trn", "invoice", "branch tax", "gst"] },
  {
    id: "receipts",
    label: "Receipt layout",
    short: "Receipts",
    description: "Logo, welcome note, return policy and contact lines printed on every register receipt.",
    group: "business",
    scope: "business",
    managed: false,
    keywords: ["receipt", "logo", "footer", "header", "branding", "printer layout", "thank you"],
  },
  { id: "sales", label: "Sales & POS rules", short: "Sales rules", description: "Discounts, returns, tips and checkout rules shared with Business Pro.", group: "business", scope: "business", managed: false, keywords: ["till", "refund", "discount", "checkout", "tips", "void"] },
  { id: "catalogue", label: "Products & inventory", short: "Products", description: "Catalogue, units, stock rules and profile-specific settings.", group: "business", scope: "business", managed: false, keywords: ["sku", "barcode", "expiry", "fefo", "weighed", "garment", "recipes"] },
  { id: "customers", label: "Customers & loyalty", short: "Customers", description: "Customer records, loyalty, credit and groups shared with Business Pro.", group: "business", scope: "business", managed: false, keywords: ["loyalty", "points", "credit", "tiers", "groups"] },
  { id: "export", label: "Export data", short: "Export", description: "Download authorized sales and customer lists as JSON.", group: "business", scope: "branch", managed: false, reports: true, profiles: ["restaurant", "cafe", "quick_service"], keywords: ["download", "json", "bills", "backup"] },
  { id: "staff", label: "Staff & permissions", short: "Staff & access", description: "Register staff, roles, permission matrices and PIN provisioning.", group: "business", scope: "branch", managed: false, staff: true, keywords: ["pin", "role", "cashier", "permissions"] },
  { id: "modules", label: "Modules & add-ons", short: "Modules", description: "Enable and manage business modules, add-ons and plan features.", group: "business", scope: "business", managed: false, keywords: ["addon", "subscription", "entitlement"] },
  { id: "workflows", label: "Workflows & operations", short: "Workflows", description: "Operating rules. Laundry production lives in its own pages.", group: "business", scope: "business", managed: false, keywords: ["approval", "workflow"] },
  { id: "laundry-services", label: "Laundry services", short: "Services", description: "Service catalogue, piece and kilogram pricing.", group: "business", scope: "business", managed: false, profiles: ["laundry"], keywords: ["garment", "kg", "service"] },
  { id: "laundry-workflows", label: "Laundry workflows", short: "Laundry flow", description: "Workflow templates and tracking mode.", group: "business", scope: "business", managed: false, profiles: ["laundry"], keywords: ["stages", "tracking", "express"] },
  { id: "laundry-stations", label: "Production stations", short: "Production", description: "Stations this role can open.", group: "business", scope: "branch", managed: false, profiles: ["laundry"], keywords: ["intake", "packing", "ready"] },
  { id: "laundry-machines", label: "Machines", short: "Machines", description: "Machine registration for this branch.", group: "business", scope: "branch", managed: false, profiles: ["laundry"], keywords: ["washer", "dryer", "cycle"] },
  { id: "laundry-quality", label: "Quality rules", short: "Quality", description: "Inspection checks recorded on the floor.", group: "business", scope: "business", managed: false, profiles: ["laundry"], keywords: ["stain", "rework", "inspector"] },
  { id: "laundry-tags", label: "Tags and labels", short: "Tags", description: "Tags issued when the server accepts an order.", group: "business", scope: "business", managed: false, profiles: ["laundry"], keywords: ["tag", "reprint"] },
  { id: "integrations", label: "Integrations", short: "Integrations", description: "Payment and accounting connections. Secrets stay masked on this register.", group: "business", scope: "business", managed: false, keywords: ["api", "erp", "payment"] },
  { id: "notifications", label: "Alerts & notifications", short: "Alerts", description: "Channels, customer message events and FEFO thresholds.", group: "business", scope: "business", managed: false, keywords: ["alert", "stock alert", "notifications", "whatsapp", "sms", "email"] },
  { id: "audit", label: "Audit trail", short: "Audit trail", description: "Who last changed business settings. The trail is read-only.", group: "business", scope: "business", managed: true, keywords: ["history", "actor"] },
  { id: "terminal", label: "Register & terminal", short: "Register", description: "This terminal, its branch, and activation.", group: "system", scope: "register", managed: false, keywords: ["activation", "device", "terminal"] },
  {
    id: "connectivity",
    label: "Connectivity & offline",
    short: "Connectivity",
    description: "Network, printer and drawer, offline operation, synchronization, and local diagnostics on this register.",
    group: "system",
    scope: "register",
    managed: false,
    keywords: ["offline", "online", "api", "printer", "drawer", "scale", "scanner", "sync", "queue", "pending", "conflict", "diagnostics", "network", "storage"],
  },
  { id: "security", label: "Security & session", short: "Security", description: "Active session, register unlock rules, and read-only policy posture. Lock stays in the outer sidebar.", group: "system", scope: "register", managed: true, keywords: ["lock", "pin", "session", "2fa", "auth"] },
  { id: "appearance", label: "Appearance & language", short: "Appearance", description: "Accent, theme, and checkout density on this register.", group: "system", scope: "register", managed: false, keywords: ["theme", "dark", "language", "density"] },
  { id: "keyboard", label: "Keyboard & shortcuts", short: "Shortcuts", description: "Touch keyboard status and built-in shortcut reference. Shortcut editing is not available.", group: "system", scope: "register", managed: false, keywords: ["shortcut", "touch", "barcode", "scanner", "keypad"] },
  { id: "updates", label: "Updates", short: "Updates", description: "Check for updates, review release metadata, and see platform update policy for this register.", group: "system", scope: "register", managed: false, keywords: ["version", "installer", "downloads", "release", "checksum"] },
];

/** Overview cards skip the Overview entry itself. */
export function settingsNavigationEntries(routes: readonly SettingsRoute[]): SettingsRoute[] {
  return routes.filter((item) => item.id !== "overview");
}

/** In-page tabs on Connectivity & Offline. */
export type ConnectivityTab = "overview" | "network" | "printer" | "offline" | "sync" | "data";

export const CONNECTIVITY_TABS: readonly { id: ConnectivityTab; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "network", label: "Network" },
  { id: "printer", label: "Printer & Drawer" },
  { id: "offline", label: "Offline Mode" },
  { id: "sync", label: "Synchronization" },
  { id: "data", label: "Data & Diagnostics" },
];

const CONNECTIVITY_TAB_IDS = new Set<string>(CONNECTIVITY_TABS.map((tab) => tab.id));

/** Old sidebar sections now open Connectivity on a specific tab. */
const SECTION_ALIASES: Record<string, string> = {
  hardware: "connectivity",
  sync: "connectivity",
  diagnostics: "connectivity",
  "till-rules": "sales",
  "branch-tax": "tax",
  vat: "tax",
  "module-settings": "modules",
  "module-setup": "modules",
  addons: "modules",
  "addon-access": "modules",
  stores: "business-profile",
  roles: "staff",
  registers: "terminal",
  downloads: "updates",
  currencies: "currency",
  "laundry-floor": "laundry-workflows",
  exports: "export",
  "receipt-layout": "receipts",
};

const TAB_ALIASES: Record<string, ConnectivityTab> = {
  hardware: "printer",
  sync: "sync",
  diagnostics: "data",
};

const KNOWN = new Set(SETTINGS_ROUTES.map((item) => item.id));

function hashParts(hash: string): { path: string; query: string } {
  const raw = hash.startsWith("#") ? hash.slice(1) : hash;
  const [path = "", query = ""] = raw.split("?");
  return { path, query };
}

export function settingsSection(hash: string): string {
  const { path } = hashParts(hash);
  if (path === "/settings" || path === "/settings/") return "overview";
  if (!path.startsWith("/settings/")) return "overview";
  const raw = path.slice("/settings/".length);
  const id = SECTION_ALIASES[raw] ?? raw;
  return KNOWN.has(id) ? id : "overview";
}

/** Active Connectivity tab from `#/settings/connectivity?tab=printer` or legacy `#/settings/hardware`. */
export function connectivityTab(hash: string): ConnectivityTab {
  const { path, query } = hashParts(hash);
  const section = path.startsWith("/settings/") ? path.slice("/settings/".length) : "";
  if (TAB_ALIASES[section]) return TAB_ALIASES[section];
  const params = new URLSearchParams(query);
  const tab = params.get("tab") ?? "";
  if (CONNECTIVITY_TAB_IDS.has(tab)) return tab as ConnectivityTab;
  return "overview";
}

export function settingsLocation(id: string, tab?: ConnectivityTab): string {
  const mapped = SECTION_ALIASES[id] ?? id;
  if (mapped === "overview") return "#/settings";
  if (!KNOWN.has(mapped)) return "#/settings";
  if (mapped === "connectivity") {
    const next = tab ?? TAB_ALIASES[id] ?? "overview";
    return next === "overview" ? "#/settings/connectivity" : `#/settings/connectivity?tab=${next}`;
  }
  return `#/settings/${mapped}`;
}

export function visibleSettings(profile: string, staff: boolean, reports = false): SettingsRoute[] {
  return SETTINGS_ROUTES.filter((item) => {
    if (item.profiles && !item.profiles.includes(profile)) return false;
    if (item.staff && !staff) return false;
    if (item.reports && !reports) return false;
    return true;
  });
}

export function searchSettings(routes: readonly SettingsRoute[], query: string): SettingsRoute[] {
  const text = query.trim().toLowerCase();
  if (text === "") return [];
  return routes.filter((item) =>
    [item.label, item.short, item.description, item.scope, ...item.keywords].join(" ").toLowerCase().includes(text),
  );
}

export function scopeLabel(scope: SettingsScope, managed: boolean): string {
  if (managed && scope !== "register") return "Read-only on register";
  if (scope === "business") return "Business-wide";
  if (scope === "branch") return "Branch-specific";
  return "Register-specific";
}

/** Save stays off until a different supported currency is chosen and the user may change it. */
export function currencySaveEnabled(current: string, choice: string, canManage: boolean, busy: boolean): boolean {
  return canManage && !busy && choice !== current && isSupportedCurrency(choice);
}
