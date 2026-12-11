import type { AppUpdate, UpdateCheckReport, UpdateCheckStatus } from "../../lib/tauri";

export type UpdatesTabId = "overview" | "components" | "notes" | "policy";

export const UPDATES_TABS: readonly { id: UpdatesTabId; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "components", label: "Components" },
  { id: "notes", label: "Release Notes" },
  { id: "policy", label: "Update Policy" },
];

export type ComponentHealth = "ok" | "warn" | "unknown" | "offline";

export interface ComponentRow {
  id: string;
  label: string;
  detail: string;
  version: string;
  health: ComponentHealth;
  healthLabel: string;
}

export function statusTone(status: UpdateCheckStatus | null | undefined): "ok" | "warn" | "danger" | "busy" | "neutral" {
  if (status === "up_to_date") return "ok";
  if (status === "available") return "warn";
  if (status === "checking") return "busy";
  if (status === "offline" || status === "not_activated" || status === "error") return "danger";
  return "neutral";
}

export function statusLabel(status: UpdateCheckStatus | null | undefined): string {
  if (status === "up_to_date") return "Up to date";
  if (status === "available") return "Update available";
  if (status === "checking") return "Checking…";
  if (status === "offline") return "Unavailable offline";
  if (status === "not_activated") return "Not activated";
  if (status === "error") return "Check failed";
  if (status === "downloading") return "Downloading…";
  if (status === "installing") return "Installing…";
  return "Unknown";
}

export function formatCheckedAt(seconds: number | null | undefined): string {
  if (seconds == null || seconds <= 0) return "—";
  return new Date(seconds * 1000).toLocaleString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatPubDate(value: string | null | undefined): string {
  if (!value?.trim()) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" });
}

/** Platform behaviour — not editable preferences stored on the register. */
export const PLATFORM_UPDATE_FACTS: readonly { id: string; label: string; enabled: boolean; hint: string }[] = [
  {
    id: "auto-check",
    label: "Automatic update check",
    enabled: true,
    hint: "The desktop shell checks the trusted feed about 20 seconds after launch, then every 15 minutes while online.",
  },
  {
    id: "background-download",
    label: "Download in background",
    enabled: false,
    hint: "Packages download only after an explicit Update confirmation. Checking never silently installs.",
  },
  {
    id: "confirm-install",
    label: "Install with confirmation",
    enabled: true,
    hint: "Installation always asks before download and restart. Pending SQLite queues are preserved.",
  },
];

export function releaseNotesText(update: AppUpdate | null | undefined, status: UpdateCheckStatus | null | undefined): string {
  const notes = update?.notes?.trim();
  if (notes) return notes;
  if (status === "available") {
    return "The trusted feed published a newer installer but did not include release notes for this version.";
  }
  if (status === "up_to_date") {
    return "No newer installer is published. Changelog catalogues for past builds stay in Super Admin Downloads when authorized.";
  }
  return "Release notes appear here only when the verified update feed includes them. This register does not invent changelog entries.";
}

export function buildComponentRows(input: {
  appVersion: string;
  installedVersion: string | null;
  sqliteOk: boolean | null;
  sqliteDetail: string;
  syncOk: boolean | null;
  syncDetail: string;
  printOk: boolean | null;
  printDetail: string;
  apiOk: boolean | null;
  apiDetail: string;
}): ComponentRow[] {
  const bundled = input.installedVersion || input.appVersion;
  return [
    {
      id: "desktop",
      label: "Desktop app",
      detail: "Installed Windows package version used for update comparison.",
      version: `v${bundled}`,
      health: "ok",
      healthLabel: "Running",
    },
    {
      id: "engine",
      label: "POS engine (Rust)",
      detail: "Bundled in the same desktop process — not a separate installer.",
      version: `v${bundled}`,
      health: "ok",
      healthLabel: "Bundled",
    },
    {
      id: "sync",
      label: "Sync engine",
      detail: input.syncDetail,
      version: "Bundled",
      health: input.syncOk == null ? "unknown" : input.syncOk ? "ok" : "warn",
      healthLabel: input.syncOk == null ? "Not checked" : input.syncOk ? "Responding" : "Unavailable",
    },
    {
      id: "print",
      label: "Print path",
      detail: input.printDetail,
      version: "Bundled",
      health: input.printOk == null ? "unknown" : input.printOk ? "ok" : "warn",
      healthLabel: input.printOk == null ? "Not checked" : input.printOk ? "Responding" : "Attention",
    },
    {
      id: "sqlite",
      label: "Local DB (SQLite)",
      detail: input.sqliteDetail,
      version: input.sqliteOk == null ? "—" : "SQLite file",
      health: input.sqliteOk == null ? "unknown" : input.sqliteOk ? "ok" : "warn",
      healthLabel: input.sqliteOk == null ? "Not checked" : input.sqliteOk ? "Readable" : "Unavailable",
    },
    {
      id: "api",
      label: "Update feed host",
      detail: input.apiDetail,
      version: "—",
      health: input.apiOk == null ? "unknown" : input.apiOk ? "ok" : "offline",
      healthLabel: input.apiOk == null ? "Not checked" : input.apiOk ? "Reachable" : "Offline",
    },
  ];
}

export function emptyHistoryHonesty(): string {
  return "This register does not keep an installer history table. Successful updates replace the previous build. Platform release catalogues remain in Super Admin → Downloads.";
}

export function canInstallFromReport(report: UpdateCheckReport | null, busy: boolean): boolean {
  return Boolean(report?.status === "available" && report.update && !busy);
}
