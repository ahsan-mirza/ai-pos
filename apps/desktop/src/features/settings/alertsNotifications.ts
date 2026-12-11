import {
  Capability,
  DEFAULT_MODULE_SETTINGS,
  type BusinessSettings,
  type ModuleSettings,
} from "@ai-pos/shared-types";

/** Mirrors apps/api/app/services/message_defaults.py DEFAULT_EVENTS — do not invent keys. */
export const CUSTOMER_MESSAGE_EVENTS = [
  "receipt",
  "statement",
  "overdue_reminder",
  "warranty_expiry",
  "repair_ready",
  "repair_estimate",
  "layaway_reminder",
  "reorder_due",
  "coupon_issued",
  "reservation_confirmed",
  "reservation_updated",
  "reservation_cancelled",
] as const;

export type CustomerMessageEventKey = (typeof CUSTOMER_MESSAGE_EVENTS)[number];

export type AlertFilter = "all" | "inventory" | "sales" | "operations" | "finance" | "approvals";

export type AlertRowKind = "message_event" | "inventory_threshold" | "channel" | "template" | "operational" | "honesty";

export interface AlertCatalogueRow {
  id: string;
  kind: AlertRowKind;
  label: string;
  description: string;
  category: Exclude<AlertFilter, "all">;
  /** Filter chips this row appears under. */
  filters: AlertFilter[];
  /** Always false on POS — message_events are not on the settings snapshot. */
  enabled: boolean;
  statusLabel: string;
}

export const EVENT_LABELS: Record<CustomerMessageEventKey, string> = {
  receipt: "Digital receipt after a sale",
  statement: "Statements of account",
  overdue_reminder: "Overdue payment reminders",
  warranty_expiry: "Warranty expiring soon",
  repair_ready: "Repair ready for collection",
  repair_estimate: "Repair estimate to approve",
  layaway_reminder: "Layaway balance reminders",
  reorder_due: "Customer reorder due",
  coupon_issued: "Coupon issued",
  reservation_confirmed: "Reservation confirmed",
  reservation_updated: "Reservation updated",
  reservation_cancelled: "Reservation cancelled",
};

const EVENT_CATEGORY: Record<CustomerMessageEventKey, Exclude<AlertFilter, "all">> = {
  receipt: "sales",
  statement: "finance",
  overdue_reminder: "finance",
  warranty_expiry: "operations",
  repair_ready: "operations",
  repair_estimate: "approvals",
  layaway_reminder: "finance",
  reorder_due: "inventory",
  coupon_issued: "sales",
  reservation_confirmed: "operations",
  reservation_updated: "operations",
  reservation_cancelled: "operations",
};

/** Capability required to show an event; omit when always relevant to messaging. */
function eventCapability(key: CustomerMessageEventKey): string | null {
  if (key === "repair_ready" || key === "repair_estimate" || key === "warranty_expiry") return Capability.Repairs;
  if (key === "layaway_reminder") return Capability.QuotesLayaway;
  if (key === "reorder_due") return Capability.CustomerReorders;
  if (key === "coupon_issued") return Capability.Promotions;
  if (key.startsWith("reservation_")) return null;
  return null;
}

export function modulesOf(raw: Partial<ModuleSettings> | null | undefined): ModuleSettings {
  return {
    ...DEFAULT_MODULE_SETTINGS,
    ...(raw ?? {}),
    fefo: { ...DEFAULT_MODULE_SETTINGS.fefo, ...(raw?.fefo ?? {}) },
  };
}

export function fefoAlertDays(settings: BusinessSettings | null): number {
  return modulesOf(settings?.module_settings).fefo.alert_days;
}

export function buildAlertEventRows(enabled: ReadonlySet<string>): AlertCatalogueRow[] {
  return CUSTOMER_MESSAGE_EVENTS.filter((key) => {
    const need = eventCapability(key);
    return need == null || enabled.has(need);
  }).map((key) => {
    const category = EVENT_CATEGORY[key];
    return {
      id: `event-${key}`,
      kind: "message_event" as const,
      label: EVENT_LABELS[key],
      description: "Customer message automation. Enabled state is configured in Business Pro Reach.",
      category,
      filters: ["all", category] as AlertFilter[],
      enabled: false,
      statusLabel: "Managed in Business Pro",
    };
  });
}

export function buildAlertChannels(): AlertCatalogueRow[] {
  return (
    [
      ["whatsapp", "WhatsApp", "WhatsApp Cloud or Evolution via Reach"],
      ["sms", "SMS", "HTTP SMS gateway via Reach"],
      ["email", "Email (SMTP)", "SMTP via Reach"],
    ] as const
  ).map(([id, label, description]) => ({
    id: `channel-${id}`,
    kind: "channel" as const,
    label,
    description,
    category: "operations" as const,
    filters: ["all", "operations"] as AlertFilter[],
    enabled: false,
    statusLabel: "Managed in Business Pro",
  }));
}

export function buildTemplateRows(): AlertCatalogueRow[] {
  return (
    [
      ["email", "Email templates"],
      ["whatsapp", "WhatsApp templates"],
      ["sms", "SMS templates"],
    ] as const
  ).map(([id, label]) => ({
    id: `template-${id}`,
    kind: "template" as const,
    label,
    description: "Message templates stay in Business Pro Reach. Counts are not shown without a messaging read.",
    category: "operations" as const,
    filters: ["all", "operations"] as AlertFilter[],
    enabled: false,
    statusLabel: "Managed in Business Pro",
  }));
}

export function buildInventoryThresholdRow(enabled: ReadonlySet<string>, alertDays: number): AlertCatalogueRow | null {
  if (!enabled.has(Capability.Fefo)) return null;
  return {
    id: "inventory-fefo",
    kind: "inventory_threshold",
    label: "FEFO / expiry alert days",
    description: `Alert window from module settings: ${alertDays} days. Edited in Business Pro module settings.`,
    category: "inventory",
    filters: ["all", "inventory"],
    enabled: true,
    statusLabel: `${alertDays} days`,
  };
}

export function buildOperationalRows(input: {
  offline: boolean;
  registerLabel: string | null;
  subscriptionOperational: boolean | null;
}): AlertCatalogueRow[] {
  return [
    {
      id: "ops-register",
      kind: "operational",
      label: "Register online / offline",
      description: "Status published by the open page. Not a customer message automation.",
      category: "operations",
      filters: ["all", "operations"],
      enabled: !input.offline,
      statusLabel: input.offline ? "Offline" : input.registerLabel ?? "Online",
    },
    {
      id: "ops-subscription",
      kind: "operational",
      label: "Subscription / entitlement",
      description: "From the accepted business settings snapshot. Not editable on this register.",
      category: "finance",
      filters: ["all", "finance"],
      enabled: input.subscriptionOperational !== false,
      statusLabel:
        input.subscriptionOperational == null
          ? "—"
          : input.subscriptionOperational
            ? "Operational"
            : "Not operational",
    },
  ];
}

export function filterAlertRows(rows: readonly AlertCatalogueRow[], filter: AlertFilter, query: string): AlertCatalogueRow[] {
  const needle = query.trim().toLowerCase();
  return rows.filter((row) => {
    if (filter !== "all" && !row.filters.includes(filter)) return false;
    if (!needle) return true;
    return [row.label, row.description, row.statusLabel, row.id].some((value) => value.toLowerCase().includes(needle));
  });
}

export function alertFilterCounts(rows: readonly AlertCatalogueRow[]): Record<AlertFilter, number> {
  return {
    all: rows.length,
    inventory: rows.filter((row) => row.filters.includes("inventory")).length,
    sales: rows.filter((row) => row.filters.includes("sales")).length,
    operations: rows.filter((row) => row.filters.includes("operations")).length,
    finance: rows.filter((row) => row.filters.includes("finance")).length,
    approvals: rows.filter((row) => row.filters.includes("approvals")).length,
  };
}

/** Known inventable keys that must never appear in the catalogue. */
export const FORBIDDEN_INVENTED_ALERT_KEYS = [
  "low_stock",
  "push",
  "desktop_push",
  "high_discount",
  "shift_open",
  "backup_completed",
  "system_update",
] as const;
