import {
  AUDIT_ACTION_LABELS,
  SENSITIVE_AUDIT_ACTIONS,
  type AuditActionType,
  type AuditLogRow,
  type AuditSummary,
} from "@ai-pos/shared-types";

export type AuditCategoryId = "all" | "user" | "data" | "config" | "security";

export type AuditSeverity = "high" | "medium" | "info";

export const AUDIT_CATEGORY_TABS: { id: AuditCategoryId; label: string }[] = [
  { id: "all", label: "All Events" },
  { id: "user", label: "User Activity" },
  { id: "data", label: "Data Changes" },
  { id: "config", label: "Configurations" },
  { id: "security", label: "Security" },
];

/** Action types that count toward the User Activity metric and tab. */
export const USER_ACTION_TYPES: readonly AuditActionType[] = [
  "LOGIN_PIN",
  "LOGIN_PASSWORD",
  "EXPORT_DATA",
  "MANAGER_OVERRIDE",
];

/** Action types that count toward Configuration. */
export const CONFIG_ACTION_TYPES: readonly AuditActionType[] = ["REGISTER_SETTINGS", "ROLE_CHANGE"];

/** Action types that count toward Data Changes. */
export const DATA_ACTION_TYPES: readonly AuditActionType[] = [
  "CREATE",
  "UPDATE",
  "DELETE",
  "MANUAL_STOCK_ADJUSTMENT",
  "EXPIRED_STOCK_SOLD",
];

/** Medium severity when the row is not flagged sensitive. */
const MEDIUM_ACTION_TYPES: ReadonlySet<AuditActionType> = new Set([
  "REFUND_PROCESSED",
  "ITEM_VOID",
  "DRAWER_OPEN",
  "CASH_DROP",
  "PRICE_OVERRIDE",
  "CREDIT_LIMIT_OVERRIDE",
  "MANAGER_OVERRIDE",
  "MANUAL_STOCK_ADJUSTMENT",
]);

export function actionTypesForCategory(category: AuditCategoryId): AuditActionType[] | undefined {
  switch (category) {
    case "all":
      return undefined;
    case "user":
      return [...USER_ACTION_TYPES];
    case "data":
      return [...DATA_ACTION_TYPES];
    case "config":
      return [...CONFIG_ACTION_TYPES];
    case "security":
      return [...SENSITIVE_AUDIT_ACTIONS];
  }
}

function sumTypes(
  byActionType: Partial<Record<AuditActionType, number>> | undefined,
  types: readonly AuditActionType[],
): number {
  if (!byActionType) return 0;
  return types.reduce((sum, type) => sum + (byActionType[type] ?? 0), 0);
}

export type AuditMetricId = "total" | "user" | "data" | "config" | "security";

export interface AuditMetricCard {
  id: AuditMetricId;
  label: string;
  value: number;
  tone: "orange" | "green" | "yellow" | "amber" | "red";
}

/** Build metric cards from a real summary. Hide cards when summary is missing. */
export function metricCardsFromSummary(summary: AuditSummary | null): AuditMetricCard[] {
  if (!summary) return [];
  const by = summary.by_action_type;
  return [
    { id: "total", label: "Total Events", value: summary.total_actions, tone: "orange" },
    { id: "user", label: "User Actions", value: sumTypes(by, USER_ACTION_TYPES), tone: "green" },
    { id: "config", label: "Configuration", value: sumTypes(by, CONFIG_ACTION_TYPES), tone: "yellow" },
    { id: "data", label: "Data Changes", value: sumTypes(by, DATA_ACTION_TYPES), tone: "amber" },
    {
      id: "security",
      label: "Security Events",
      value: summary.sensitive_overrides,
      tone: "red",
    },
  ];
}

export function auditSeverity(row: Pick<AuditLogRow, "sensitive" | "action_type">): AuditSeverity {
  if (row.sensitive) return "high";
  if (MEDIUM_ACTION_TYPES.has(row.action_type)) return "medium";
  return "info";
}

export function severityLabel(severity: AuditSeverity): string {
  if (severity === "high") return "High";
  if (severity === "medium") return "Medium";
  return "Info";
}

/** Humanize target_entity for the Module column. */
export function moduleLabel(entity: string): string {
  const trimmed = entity.trim();
  if (!trimmed) return "System";
  return trimmed
    .replace(/[._]/g, " ")
    .replace(/\s+/g, " ")
    .split(" ")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
}

export function actionLabel(type: AuditActionType, fallback?: string): string {
  return AUDIT_ACTION_LABELS[type] ?? fallback ?? type;
}

export function rowDetails(row: AuditLogRow): string {
  if (row.reason_notes?.trim()) return row.reason_notes.trim();
  if (row.changed_fields.length > 0) {
    const fields = row.changed_fields.slice(0, 4).join(", ");
    const more = row.changed_fields.length > 4 ? ` +${row.changed_fields.length - 4}` : "";
    return `Changed: ${fields}${more}`;
  }
  if (row.target_entity_id) {
    return `${moduleLabel(row.target_entity)} · ${row.target_entity_id.slice(0, 8)}`;
  }
  return row.action || actionLabel(row.action_type);
}

const SECRET_KEY = /(password|hashed|_hash|secret|encrypted|pin$|token|iban|routing_code|account_holder|api[_-]?key|private[_-]?key)/i;

/** Drop secret-looking keys from snapshots shown in the details panel. */
export function scrubSecrets(
  value: Record<string, unknown> | null | undefined,
): Record<string, unknown> | null {
  if (!value) return null;
  const next: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    if (SECRET_KEY.test(key)) {
      next[key] = "[redacted]";
      continue;
    }
    if (item && typeof item === "object" && !Array.isArray(item)) {
      next[key] = scrubSecrets(item as Record<string, unknown>);
    } else {
      next[key] = item;
    }
  }
  return next;
}

export function severityFilterToQuery(
  severity: AuditSeverity | "",
): { sensitive_only?: boolean; action_type?: AuditActionType[] } {
  if (severity === "high") return { sensitive_only: true };
  if (severity === "medium") return { action_type: [...MEDIUM_ACTION_TYPES] };
  if (severity === "info") {
    const infoTypes = (Object.keys(AUDIT_ACTION_LABELS) as AuditActionType[]).filter(
      (type) => !SENSITIVE_AUDIT_ACTIONS.includes(type) && !MEDIUM_ACTION_TYPES.has(type),
    );
    return { action_type: infoTypes };
  }
  return {};
}
