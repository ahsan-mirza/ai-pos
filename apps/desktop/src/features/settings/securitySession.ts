import { AUDIT_ACTION_LABELS, type AuditActionType, type AuditLogRow } from "@ai-pos/shared-types";

/** Register-local PIN unlock rules (apps/desktop/src-tauri/src/auth.rs + browserPin.ts). */
export const REGISTER_PIN_LENGTH = 4;
export const REGISTER_PIN_MAX_ATTEMPTS = 5;
export const REGISTER_PIN_LOCKOUT_MINUTES = 5;

/** Online unlock persistence window before the register clears the local session row. */
export const REGISTER_SESSION_HOURS = 24;

/** Security-related audit action types for the compact events table. */
export const SECURITY_EVENT_TYPES: readonly AuditActionType[] = [
  "LOGIN_PIN",
  "LOGIN_PASSWORD",
  "MANAGER_OVERRIDE",
  "ROLE_CHANGE",
  "DRAWER_OPEN",
  "EXPORT_DATA",
  "REGISTER_SETTINGS",
];

export type SecurityTabId =
  | "overview"
  | "authentication"
  | "sessions"
  | "access"
  | "policies"
  | "device"
  | "events";

export const SECURITY_TABS: { id: SecurityTabId; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "authentication", label: "Authentication" },
  { id: "sessions", label: "Sessions" },
  { id: "access", label: "Access Control" },
  { id: "policies", label: "Policies" },
  { id: "device", label: "Device" },
  { id: "events", label: "Security Events" },
];

const PERMISSION_GROUPS: { id: string; label: string; match: (permission: string) => boolean }[] = [
  { id: "pos", label: "POS / Sales", match: (p) => p.startsWith("pos:") || p.startsWith("sales:") || p === "kds:operate" },
  { id: "inventory", label: "Inventory", match: (p) => p.startsWith("inventory:") || p.startsWith("portal:inventory") || p.startsWith("replenishment:") },
  { id: "customers", label: "Customers", match: (p) => p.startsWith("customers:") || p.startsWith("gift_cards:") },
  { id: "staff", label: "Staff / Payroll", match: (p) => p.startsWith("staff:") || p.startsWith("payroll:") || p.startsWith("users:") || p.startsWith("roles:") },
  { id: "settings", label: "Settings / Devices", match: (p) => p.startsWith("settings:") || p.startsWith("devices:") },
  { id: "reports", label: "Reports / Audit", match: (p) => p.startsWith("portal:reports") || p.startsWith("reports:") || p === "audit:read" },
  { id: "laundry", label: "Laundry", match: (p) => p.startsWith("laundry:") },
  { id: "pharmacy", label: "Pharmacy", match: (p) => p.startsWith("pharmacy:") },
  { id: "finance", label: "Finance", match: (p) => p.startsWith("expenses:") || p.startsWith("payables:") || p.startsWith("banking:") || p.startsWith("accounting:") || p.startsWith("currencies:") },
];

export interface PermissionGroupSummary {
  id: string;
  label: string;
  count: number;
}

/** Group the signed-in user's permissions for a read-only access summary. */
export function summarizePermissions(permissions: readonly string[]): PermissionGroupSummary[] {
  const counts = new Map<string, number>();
  const other: string[] = [];
  for (const permission of permissions) {
    const group = PERMISSION_GROUPS.find((item) => item.match(permission));
    if (!group) {
      other.push(permission);
      continue;
    }
    counts.set(group.id, (counts.get(group.id) ?? 0) + 1);
  }
  const rows = PERMISSION_GROUPS.filter((group) => (counts.get(group.id) ?? 0) > 0).map((group) => ({
    id: group.id,
    label: group.label,
    count: counts.get(group.id) ?? 0,
  }));
  if (other.length > 0) rows.push({ id: "other", label: "Other", count: other.length });
  return rows;
}

export const SENSITIVE_OPERATIONS: { permission: string; label: string }[] = [
  { permission: "pos:refund", label: "Refunds" },
  { permission: "pos:discount", label: "Discounts" },
  { permission: "pos:price_override", label: "Price override" },
  { permission: "pos:drawer_override", label: "Drawer override" },
  { permission: "pos:void_sent_item", label: "Void sent items" },
  { permission: "pos:credit_sale", label: "Credit sale" },
  { permission: "inventory:adjust_stock", label: "Stock adjustments" },
  { permission: "audit:read", label: "Audit trail" },
  { permission: "settings:manage", label: "Business settings" },
  { permission: "roles:manage", label: "Role management" },
];

export function sensitivePermissionsHeld(permissions: readonly string[]): string[] {
  const set = new Set(permissions);
  return SENSITIVE_OPERATIONS.filter((item) => set.has(item.permission)).map((item) => item.label);
}

export function branchScopeLabel(storeId: string | null): string {
  return storeId ? "Branch-scoped" : "Business-wide";
}

export function authMethodLabel(mode: "online" | "offline"): string {
  return mode === "offline" ? "PIN unlock (offline cache)" : "PIN unlock (online)";
}

export function sessionStatusLabel(mode: "online" | "offline"): string {
  return mode === "offline" ? "Offline unlock · no access token" : "Online session";
}

export function formatUnlockAt(unlockedAt: number, timeZone?: string | null): string {
  if (!Number.isFinite(unlockedAt) || unlockedAt <= 0) return "—";
  const date = new Date(unlockedAt * 1000);
  if (Number.isNaN(date.getTime())) return "—";
  try {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: timeZone?.trim() || undefined,
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).format(date);
  } catch {
    return date.toISOString();
  }
}

export function securityEventLabel(row: Pick<AuditLogRow, "action_type" | "action">): string {
  return AUDIT_ACTION_LABELS[row.action_type] ?? row.action ?? row.action_type;
}

export function entitlementLabel(code?: string | null): string {
  const value = code?.trim();
  if (!value) return "Not reported";
  return value.replace(/_/g, " ");
}
