/**
 * Data & Diagnostics tab — balanced two-column alignment redesign.
 * Register-local storage metrics + redacted export. Does not own network/sync UIs.
 */
import { Permission } from "@ai-pos/shared-types";
import {
  Activity,
  Database,
  Download,
  ExternalLink,
  HardDrive,
  Layers,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import type { CashierSession, StorageStats } from "../../../lib/tauri";
import { SettingsConfirmationDialog } from "../settingsUi";
import {
  RegisterSettingsOutlineButton,
  RegisterSettingsSecondaryButton,
  RegisterSettingsSection,
  RegisterSettingsStatus,
  formatRegisterBytes,
} from "./registerSettingsUi";

/** Maps to existing Register Settings chrome; kept as a named surface for the redesign checklist. */
export function DataDiagnosticsHeader({ children }: { children?: ReactNode }) {
  return children ? <>{children}</> : null;
}

/** Tabs stay on ConnectivityOfflinePanel (`RegisterSettingsTabs`). */
export function DataDiagnosticsTabNavigation({ children }: { children?: ReactNode }) {
  return children ? <>{children}</> : null;
}

export function DiagnosticsContentGrid({ children }: { children: ReactNode }) {
  return (
    <div
      className="grid items-stretch gap-4 lg:grid-cols-2"
      data-diagnostics-content-grid
    >
      {children}
    </div>
  );
}

export function displayMeasuredBytes(bytes: number | null | undefined): string {
  if (bytes == null || !Number.isFinite(bytes) || bytes < 0) return "—";
  return formatRegisterBytes(bytes);
}

/** Disk free space: Rust returns 0 when the probe fails — never treat that as a real 0 B free. */
export function displayAvailableStorage(bytes: number | null | undefined): string {
  if (bytes == null || !Number.isFinite(bytes) || bytes <= 0) return "Not available";
  return formatRegisterBytes(bytes);
}

export function displayCacheBytes(bytes: number | null | undefined, measured: boolean): string {
  if (!measured) return "Not available";
  if (bytes == null || !Number.isFinite(bytes) || bytes < 0) return "Not available";
  return formatRegisterBytes(bytes);
}

export function StorageStatusBadge({
  tone,
  children,
}: {
  tone: "ok" | "warn" | "danger" | "neutral";
  children: ReactNode;
}) {
  return <RegisterSettingsStatus tone={tone}>{children}</RegisterSettingsStatus>;
}

export function StorageMetricRow({
  icon: Icon,
  label,
  value,
  action,
}: {
  icon: LucideIcon;
  label: string;
  value: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div
      className="flex min-h-[2.75rem] items-center gap-3 border-b border-zinc-100 py-3 last:border-b-0 last:pb-0 first:pt-0"
      data-storage-metric-row
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-50 text-zinc-500">
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm text-zinc-600">{label}</p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <span className="text-sm font-semibold tabular-nums text-zinc-900">{value}</span>
        {action}
      </div>
    </div>
  );
}

export function CacheMaintenanceAction({
  onClick,
  disabled,
}: {
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <RegisterSettingsOutlineButton onClick={onClick} disabled={disabled} ariaLabel="Clear Cache">
      <Trash2 className="h-4 w-4" aria-hidden="true" />
      Clear Cache
    </RegisterSettingsOutlineButton>
  );
}

export function DiagnosticExportAction({
  onClick,
  disabled,
  busy,
}: {
  onClick: () => void;
  disabled?: boolean;
  busy?: boolean;
}) {
  return (
    <RegisterSettingsOutlineButton onClick={onClick} disabled={disabled || busy}>
      <Download className="h-4 w-4" aria-hidden="true" />
      {busy ? "Exporting…" : "Export"}
    </RegisterSettingsOutlineButton>
  );
}

export function SyncCenterNavigationAction({ onClick }: { onClick: () => void }) {
  return (
    <RegisterSettingsSecondaryButton onClick={onClick} ariaLabel="Open Sync Center">
      <ExternalLink className="h-4 w-4" aria-hidden="true" />
      Open Sync Center
    </RegisterSettingsSecondaryButton>
  );
}

export function DiagnosticStatusRow({ children }: { children: ReactNode }) {
  return (
    <li className="border-b border-zinc-100 py-2.5 text-sm text-zinc-700 last:border-b-0" data-diagnostic-status-row>
      {children}
    </li>
  );
}

export function DiagnosticsExportProgress({ busy, label }: { busy: boolean; label?: string }) {
  if (!busy) return null;
  return (
    <p role="status" className="mt-3 text-sm text-zinc-600" data-diagnostics-export-progress>
      {label ?? "Creating redacted support bundle…"}
    </p>
  );
}

export function DiagnosticsResultState({
  message,
  tone = "neutral",
}: {
  message: string | null;
  tone?: "neutral" | "ok" | "danger";
}) {
  if (!message) return null;
  const color =
    tone === "ok" ? "text-emerald-800" : tone === "danger" ? "text-red-700" : "text-zinc-700";
  return (
    <p role="status" className={`mt-3 text-sm ${color}`} data-diagnostics-result>
      {message}
    </p>
  );
}

export function DiagnosticsConfirmationModal({
  open,
  cacheLabel,
  busy,
  error,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  cacheLabel: string;
  busy: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  if (!open) return null;
  return (
    <SettingsConfirmationDialog
      title="Clear disposable cache?"
      subtitle="Only derived media cache files are removed. Pending sales, sync queues, inventory, and audit history stay intact."
      busy={busy}
      error={error}
      confirmLabel={busy ? "Clearing…" : "Clear Cache"}
      onCancel={onCancel}
      onConfirm={onConfirm}
    >
      <p>
        Estimated disposable cache: <strong className="tabular-nums">{cacheLabel}</strong>
      </p>
      <p className="text-zinc-500">Offline checkout data and SQLite operational tables are not deleted.</p>
    </SettingsConfirmationDialog>
  );
}

export function LocalStorageCard({
  storage,
  storageLoading,
  desktopOnly,
  syncQueueBatches,
  onRequestClearCache,
  clearBusy,
  notice,
  noticeTone,
}: {
  storage: StorageStats | null;
  storageLoading: boolean;
  desktopOnly: boolean;
  syncQueueBatches: number;
  onRequestClearCache: () => void;
  clearBusy?: boolean;
  notice?: string | null;
  noticeTone?: "neutral" | "ok" | "danger";
}) {
  const measured = storage != null;
  const databaseValue = desktopOnly
    ? "Desktop register only"
    : storageLoading
      ? "Reading…"
      : measured
        ? `${displayMeasuredBytes(storage.databaseBytes)} · SQLite`
        : "Not available";
  const availableValue = desktopOnly
    ? "—"
    : storageLoading
      ? "Reading…"
      : measured
        ? displayAvailableStorage(storage.availableBytes)
        : "Not available";
  const cacheValue = desktopOnly
    ? "—"
    : storageLoading
      ? "Reading…"
      : displayCacheBytes(storage?.cacheBytes, measured);
  const budgetWarn =
    measured &&
    storage.databaseBudgetBytes > 0 &&
    storage.databaseBytes / storage.databaseBudgetBytes > 0.85;

  return (
    <div
      className="h-full min-h-0 [&>section]:flex [&>section]:h-full [&>section]:flex-col [&>section>div:last-child]:flex [&>section>div:last-child]:min-h-0 [&>section>div:last-child]:flex-1 [&>section>div:last-child]:flex-col"
      data-local-storage-card
    >
      <RegisterSettingsSection
        title="Local data & storage"
        description="SQLite holds operational data. Only disposable media cache may be cleared here."
        icon={<Database className="h-4 w-4" aria-hidden="true" />}
      >
        <div className="flex min-h-0 flex-1 flex-col">
          {budgetWarn ? (
            <div className="mb-3">
              <StorageStatusBadge tone="warn">
                Local SQLite is using most of its budget ({displayMeasuredBytes(storage!.databaseBytes)}).
              </StorageStatusBadge>
            </div>
          ) : null}
          <div className="min-w-0">
            <StorageMetricRow icon={Database} label="Local database (SQLite)" value={databaseValue} />
            <StorageMetricRow icon={HardDrive} label="Available storage" value={availableValue} />
            <StorageMetricRow
              icon={Layers}
              label="Sync queue batches"
              value={desktopOnly && !measured ? "—" : String(syncQueueBatches)}
            />
            <StorageMetricRow
              icon={Trash2}
              label="Disposable cache"
              value={cacheValue}
              action={
                <CacheMaintenanceAction
                  onClick={onRequestClearCache}
                  disabled={clearBusy || desktopOnly}
                />
              }
            />
          </div>
          <DiagnosticsResultState message={notice ?? null} tone={noticeTone} />
        </div>
      </RegisterSettingsSection>
    </div>
  );
}

export function DiagnosticsCard({
  version,
  settingsLoadError,
  session,
  onExport,
  exportBusy,
  exportNotice,
  exportTone,
  onOpenSyncCenter,
}: {
  version: string;
  settingsLoadError: string | null;
  session: CashierSession;
  onExport: () => void;
  exportBusy: boolean;
  exportNotice: string | null;
  exportTone?: "neutral" | "ok" | "danger";
  onOpenSyncCenter: () => void;
}) {
  const hasManage = session.user.permissions.includes(Permission.SettingsManage);
  return (
    <div
      className="h-full min-h-0 [&>section]:flex [&>section]:h-full [&>section]:flex-col [&>section>div:last-child]:flex [&>section>div:last-child]:min-h-0 [&>section>div:last-child]:flex-1 [&>section>div:last-child]:flex-col"
      data-diagnostics-card
    >
      <RegisterSettingsSection
        title="Diagnostics"
        description="Export a redacted support bundle. Secrets are excluded."
        icon={<Activity className="h-4 w-4" aria-hidden="true" />}
        action={
          <DiagnosticExportAction onClick={onExport} busy={exportBusy} disabled={exportBusy} />
        }
      >
        <div className="flex min-h-0 flex-1 flex-col">
          <ul className="min-w-0 list-none p-0">
            <DiagnosticStatusRow>
              POS version <strong className="font-semibold text-zinc-900">v{version}</strong>
            </DiagnosticStatusRow>
            <DiagnosticStatusRow>
              <strong className="font-semibold text-zinc-900">Business settings:</strong>{" "}
              {settingsLoadError ? `error — ${settingsLoadError}` : "loaded or cached"}
            </DiagnosticStatusRow>
            <DiagnosticStatusRow>No passwords, PIN hashes, tokens, or private keys</DiagnosticStatusRow>
            <DiagnosticStatusRow>
              <strong className="font-semibold text-zinc-900">Permissions:</strong>{" "}
              {hasManage ? "settings:manage present" : "operator view"}
            </DiagnosticStatusRow>
          </ul>
          <DiagnosticsExportProgress busy={exportBusy} />
          <DiagnosticsResultState message={exportNotice} tone={exportTone} />
          <div className="mt-auto flex flex-wrap gap-2 pt-4">
            <SyncCenterNavigationAction onClick={onOpenSyncCenter} />
          </div>
        </div>
      </RegisterSettingsSection>
    </div>
  );
}

export function DataDiagnosticsPage({
  storage,
  storageLoading,
  desktopOnly,
  syncQueueBatches,
  version,
  settingsLoadError,
  session,
  onClearCache,
  onExport,
  onOpenSyncCenter,
}: {
  storage: StorageStats | null;
  storageLoading: boolean;
  desktopOnly: boolean;
  syncQueueBatches: number;
  version: string;
  settingsLoadError: string | null;
  session: CashierSession;
  onClearCache: () => Promise<{ message: string; removed: number }>;
  onExport: () => Promise<{ path: string }>;
  onOpenSyncCenter: () => void;
}) {
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearBusy, setClearBusy] = useState(false);
  const [clearError, setClearError] = useState<string | null>(null);
  const [storageNotice, setStorageNotice] = useState<string | null>(null);
  const [storageTone, setStorageTone] = useState<"neutral" | "ok" | "danger">("neutral");
  const [exportBusy, setExportBusy] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [exportTone, setExportTone] = useState<"neutral" | "ok" | "danger">("neutral");

  const cacheLabel =
    storage != null ? displayCacheBytes(storage.cacheBytes, true) : desktopOnly ? "Not available" : "Not available";

  const requestClear = () => {
    setClearError(null);
    setStorageNotice(null);
    if (desktopOnly) {
      setStorageTone("neutral");
      setStorageNotice("Cache clearing runs on the desktop register shell.");
      return;
    }
    setConfirmClear(true);
  };

  const confirmClearCache = async () => {
    setClearBusy(true);
    setClearError(null);
    try {
      const result = await onClearCache();
      setConfirmClear(false);
      setStorageTone("ok");
      setStorageNotice(result.message);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setClearError(message);
      setStorageTone("danger");
      setStorageNotice(message);
    } finally {
      setClearBusy(false);
    }
  };

  const runExport = async () => {
    setExportBusy(true);
    setExportNotice(null);
    setExportTone("neutral");
    try {
      const result = await onExport();
      setExportTone("ok");
      setExportNotice(`Saved redacted diagnostics to ${result.path}.`);
    } catch (error) {
      setExportTone("danger");
      setExportNotice(error instanceof Error ? error.message : String(error));
    } finally {
      setExportBusy(false);
    }
  };

  return (
    <div data-data-diagnostics-page className="space-y-4">
      <DiagnosticsContentGrid>
        <LocalStorageCard
          storage={storage}
          storageLoading={storageLoading}
          desktopOnly={desktopOnly}
          syncQueueBatches={syncQueueBatches}
          onRequestClearCache={requestClear}
          clearBusy={clearBusy}
          notice={storageNotice}
          noticeTone={storageTone}
        />
        <DiagnosticsCard
          version={version}
          settingsLoadError={settingsLoadError}
          session={session}
          onExport={() => void runExport()}
          exportBusy={exportBusy}
          exportNotice={exportNotice}
          exportTone={exportTone}
          onOpenSyncCenter={onOpenSyncCenter}
        />
      </DiagnosticsContentGrid>

      <DiagnosticsConfirmationModal
        open={confirmClear}
        cacheLabel={cacheLabel}
        busy={clearBusy}
        error={clearError}
        onCancel={() => {
          if (!clearBusy) setConfirmClear(false);
        }}
        onConfirm={() => void confirmClearCache()}
      />
    </div>
  );
}
