import { Capability, Permission } from "@ai-pos/shared-types";
import { AxizTabs } from "@ai-pos/ui";
import {
  Activity,
  CheckCircle2,
  Database,
  HardDrive,
  RefreshCw,
  Wifi,
  WifiOff,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import type { SyncState } from "../../components/shell/syncState";
import { ui } from "../../components/shell/tokens";
import { terminal } from "../../config/terminal";
import { useAppVersion } from "../../lib/appVersion";
import { useCapabilities } from "../../lib/capabilities";
import {
  clearDisposableCache,
  conflictCount,
  connectivityStatus,
  exportRegisterDiagnostics,
  flushSync,
  inTauri,
  pendingCount,
  probePrinter,
  rejectedCount,
  storageStats,
  type CashierSession,
  type ConnectivityStatus,
  type PrinterProbe,
  type StorageStats,
} from "../../lib/tauri";
import { SyncCenterModal } from "../sync/SyncCenterModal";
import { linkSnapshot, subscribeLink } from "../sync/autoReconnect";
import { endpointKind, OFFLINE_NOTICE } from "../sync/connectivity";
import { PrinterSettingsModal } from "../printing/PrinterSettingsModal";
import { ReceiptHardwareCard } from "../printing/ReceiptHardwareCard";
import { sampleReceipt } from "../printing/saleReceipt";
import { ScaleSettingsCard } from "./ScaleSettingsCard";
import {
  CONNECTIVITY_TABS,
  connectivityTab,
  settingsLocation,
  type ConnectivityTab,
} from "./settingsRoutes";
import {
  SettingsOwnershipBadge,
  SettingsSection,
  SettingsSectionCard,
  SettingsStatus,
  SettingsSwitch,
} from "./settingsUi";

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function when(isoOrSeconds: string | number | null | undefined): string {
  if (isoOrSeconds == null || isoOrSeconds === "") return "—";
  if (typeof isoOrSeconds === "number") {
    if (isoOrSeconds <= 0) return "—";
    return new Date(isoOrSeconds * 1000).toLocaleString();
  }
  const date = new Date(isoOrSeconds);
  return Number.isNaN(date.getTime()) ? isoOrSeconds : date.toLocaleString();
}

export function ConnectivityOfflinePanel({
  cashier,
  offline,
  registerStatus,
  settingsLoadError,
  settingsUpdatedAt,
  entitlementRevision,
  canConfigure,
  canManageReceiptLanguage,
  session,
  initialTab,
}: {
  cashier: string;
  offline: boolean;
  registerStatus: SyncState | null;
  settingsLoadError: string | null;
  settingsUpdatedAt?: string | null;
  entitlementRevision?: number | null;
  canConfigure: boolean;
  canManageReceiptLanguage: boolean;
  session: CashierSession;
  /** Test / storybook override. Production reads the settings hash. */
  initialTab?: ConnectivityTab;
}) {
  const version = useAppVersion();
  const capabilities = useCapabilities();
  const activation = terminal();
  const [tab, setTab] = useState<ConnectivityTab>(() =>
    initialTab ?? connectivityTab(typeof window === "undefined" ? "" : window.location.hash),
  );
  const [link, setLink] = useState(() => linkSnapshot());
  const [status, setStatus] = useState<ConnectivityStatus | null>(null);
  const [probeBusy, setProbeBusy] = useState(false);
  const [probeNotice, setProbeNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(0);
  const [rejected, setRejected] = useState(0);
  const [conflicts, setConflicts] = useState(0);
  const [syncBusy, setSyncBusy] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [lastFlushAt, setLastFlushAt] = useState<number | null>(null);
  const [printer, setPrinter] = useState<PrinterProbe | null>(null);
  const [printerModal, setPrinterModal] = useState(false);
  const [hardwareTick, setHardwareTick] = useState(0);
  const [hardwareNotice, setHardwareNotice] = useState<string | null>(null);
  const [syncCenter, setSyncCenter] = useState(false);
  const [storage, setStorage] = useState<StorageStats | null>(null);
  const [storageNotice, setStorageNotice] = useState<string | null>(null);
  const [diagNotice, setDiagNotice] = useState<string | null>(null);

  const chooseTab = useCallback((next: string) => {
    const id = (CONNECTIVITY_TABS.find((item) => item.id === next)?.id ?? "overview") as ConnectivityTab;
    setTab(id);
    const hash = settingsLocation("connectivity", id);
    if (window.location.hash !== hash) {
      const base = `${window.location.pathname}${window.location.search}`;
      window.history.pushState({ posView: "settings", section: "connectivity", tab: id }, "", `${base}${hash}`);
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    }
  }, []);

  useEffect(() => {
    const sync = () => setTab(connectivityTab(window.location.hash));
    window.addEventListener("hashchange", sync);
    window.addEventListener("popstate", sync);
    return () => {
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("popstate", sync);
    };
  }, []);

  useEffect(() => subscribeLink(() => setLink(linkSnapshot())), []);

  const refreshNetwork = useCallback(async () => {
    if (!inTauri()) {
      setProbeNotice("Network probes run on the desktop register shell.");
      return;
    }
    setProbeBusy(true);
    setProbeNotice(null);
    try {
      const next = await connectivityStatus();
      setStatus(next);
      setProbeNotice(next.message);
    } catch (error) {
      setStatus(null);
      setProbeNotice(error instanceof Error ? error.message : String(error));
    } finally {
      setProbeBusy(false);
    }
  }, []);

  const refreshQueues = useCallback(async () => {
    if (!inTauri()) return;
    try {
      const [nextPending, nextRejected, nextConflicts, nextPrinter] = await Promise.all([
        pendingCount().catch(() => 0),
        rejectedCount().catch(() => 0),
        conflictCount().catch(() => 0),
        probePrinter().catch(() => null),
      ]);
      setPending(nextPending);
      setRejected(nextRejected);
      setConflicts(nextConflicts);
      setPrinter(nextPrinter);
    } catch {
      /* counts stay as last known */
    }
  }, []);

  const refreshStorage = useCallback(async () => {
    if (!inTauri()) {
      setStorage(null);
      return;
    }
    try {
      setStorage(await storageStats());
    } catch {
      setStorage(null);
    }
  }, []);

  useEffect(() => {
    void refreshNetwork();
    void refreshQueues();
    void refreshStorage();
  }, [refreshNetwork, refreshQueues, refreshStorage, hardwareTick]);

  const runSyncNow = async () => {
    if (!inTauri()) {
      setSyncNotice("Sync Now runs on the desktop register shell.");
      return;
    }
    setSyncBusy(true);
    setSyncNotice(null);
    try {
      const report = await flushSync();
      setLastFlushAt(Date.now());
      setSyncNotice(report.message || `Applied ${report.applied}. Pending ${report.pending}.`);
      await refreshQueues();
    } catch (error) {
      setSyncNotice(error instanceof Error ? error.message : String(error));
    } finally {
      setSyncBusy(false);
    }
  };

  const clearCache = async () => {
    if (!inTauri()) {
      setStorageNotice("Cache clearing runs on the desktop register shell.");
      return;
    }
    setStorageNotice(null);
    try {
      const result = await clearDisposableCache();
      setStorageNotice(result.message);
      await refreshStorage();
    } catch (error) {
      setStorageNotice(error instanceof Error ? error.message : String(error));
    }
  };

  const exportDiagnostics = async () => {
    if (!inTauri()) {
      setDiagNotice("Diagnostics export runs on the desktop register shell.");
      return;
    }
    setDiagNotice(null);
    try {
      const result = await exportRegisterDiagnostics();
      setDiagNotice(`Saved redacted diagnostics to ${result.path}.`);
    } catch (error) {
      setDiagNotice(error instanceof Error ? error.message : String(error));
    }
  };

  const online = status?.state === "online" || (status == null && link.known && link.up);
  const kind = status?.kind ?? endpointKind(status?.server ?? "", import.meta.env.PROD);
  const misconfiguredLoopback = kind === "insecure" && import.meta.env.PROD;
  const printerLine = printer?.configured
    ? `${printer.address || "Printer"} · ${printer.printerStatus || "unknown"}`
    : "Receipt printer not configured";

  return (
    <div className="space-y-4" data-settings-connectivity>
      <AxizTabs
        ariaLabel="Connectivity sections"
        tabs={CONNECTIVITY_TABS.map((item) => ({ id: item.id, label: item.label }))}
        activeTab={tab}
        onChange={chooseTab}
        controls="connectivity-panel"
      />

      <div id="connectivity-panel" role="tabpanel" className="space-y-4">
        {tab === "overview" ? (
          <>
            <div className="grid gap-4 lg:grid-cols-2">
              <SettingsSection
                title="Connection status"
                description="Verified reachability of this register’s configured server."
                icon={<Wifi className="h-4 w-4" aria-hidden="true" />}
                action={
                  <button type="button" className={`h-10 px-3 ${ui.secondaryAction}`} onClick={() => void refreshNetwork()} disabled={probeBusy}>
                    <RefreshCw size={14} aria-hidden="true" /> Refresh
                  </button>
                }
              >
                <div className="flex flex-wrap items-center gap-2">
                  <SettingsStatus tone={misconfiguredLoopback ? "danger" : online ? "ok" : offline || !online ? "warn" : "neutral"}>
                    {misconfiguredLoopback ? "Misconfigured" : online ? "Online" : offline ? "Offline session" : "Offline"}
                  </SettingsStatus>
                  <p className="text-sm text-zinc-600">{status?.message ?? link.message ?? OFFLINE_NOTICE}</p>
                </div>
                <ul className="mt-4 space-y-2 text-sm">
                  <StatusRow ok={!misconfiguredLoopback && online} label="Internet / API host" detail={misconfiguredLoopback ? "Release build points at loopback" : online ? "OK" : "Unreachable"} />
                  <StatusRow ok={online && !misconfiguredLoopback} label="Business Pro API" detail={online ? "OK" : "Not reachable"} />
                  <StatusRow ok={online && !misconfiguredLoopback} label="Sync service" detail={online ? "OK" : "Waiting for connection"} />
                </ul>
              </SettingsSection>

              <SettingsSection
                title="Offline operation"
                description="This register keeps supported sales in SQLite when the API is unreachable."
                icon={<WifiOff className="h-4 w-4" aria-hidden="true" />}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <SettingsStatus tone="ok">Enabled</SettingsStatus>
                    <p className="mt-2 text-sm text-zinc-600">
                      Offline-first checkout stays available. Online payment confirmation is never faked.
                    </p>
                  </div>
                  <SettingsSwitch checked disabled onChange={() => undefined} label="Offline operation" />
                </div>
              </SettingsSection>

              <SettingsSection
                title="Synchronization"
                description="Pending work stays queued until the server acknowledges it."
                action={
                  <button type="button" className="h-10 rounded-xl bg-primary px-4 text-sm font-semibold text-white disabled:opacity-40" disabled={syncBusy} onClick={() => void runSyncNow()}>
                    Sync Now
                  </button>
                }
              >
                <dl className="grid gap-2 text-sm sm:grid-cols-2">
                  <div><dt className="text-zinc-500">Last sync attempt</dt><dd className="font-semibold">{when(lastFlushAt ? lastFlushAt / 1000 : null)}</dd></div>
                  <div><dt className="text-zinc-500">Pending batches</dt><dd className="font-semibold tabular-nums">{pending}</dd></div>
                  <div><dt className="text-zinc-500">Rejected</dt><dd className="font-semibold tabular-nums">{rejected}</dd></div>
                  <div><dt className="text-zinc-500">Conflicts</dt><dd className="font-semibold tabular-nums">{conflicts}</dd></div>
                </dl>
                {syncNotice ? <p role="status" className="mt-3 text-sm text-zinc-600">{syncNotice}</p> : null}
              </SettingsSection>

              <SettingsSection title="Printer & drawer" description="Register-local hardware. Queue names are not business-wide settings.">
                <p className="text-sm font-semibold text-zinc-900">{printerLine}</p>
                <p className="mt-1 text-sm text-zinc-500">
                  {printer?.drawerKick ? "Drawer kick configured through the receipt printer." : "Drawer kick unavailable or not configured."}
                </p>
                <button type="button" className={`mt-3 h-10 px-4 ${ui.secondaryAction}`} onClick={() => chooseTab("printer")}>
                  Open Printer & Drawer
                </button>
              </SettingsSection>
            </div>

            <SettingsSectionCard>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Synchronization & ownership</p>
                  <dl className="mt-2 grid gap-2 text-sm sm:grid-cols-3">
                    <div><dt className="text-zinc-500">Config revision</dt><dd className="font-semibold">{entitlementRevision && entitlementRevision > 0 ? `v${entitlementRevision}` : "—"}</dd></div>
                    <div><dt className="text-zinc-500">Ownership</dt><dd className="font-semibold">Hardware local · policies Business Pro</dd></div>
                    <div><dt className="text-zinc-500">Settings synced</dt><dd className="font-semibold">{when(settingsUpdatedAt)}</dd></div>
                  </dl>
                </div>
                <button type="button" className={`h-10 px-4 ${ui.secondaryAction}`} onClick={() => setSyncCenter(true)}>
                  View Sync Center
                </button>
              </div>
              <div className="mt-3">
                <SettingsOwnershipBadge>
                  Printer queues and drawer settings stay on this register. Receipt language and business policies sync with Business Pro.
                </SettingsOwnershipBadge>
              </div>
              {registerStatus ? <p className="mt-2 text-xs text-zinc-500">{registerStatus.label}. {registerStatus.title}</p> : null}
            </SettingsSectionCard>
          </>
        ) : null}

        {tab === "network" ? (
          <div className="grid gap-4 lg:grid-cols-2">
            <SettingsSection
              title="Network connectivity"
              description="Each check uses this register’s activated API base URL."
              icon={<Wifi className="h-4 w-4" aria-hidden="true" />}
              action={
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={`h-10 px-3 ${ui.secondaryAction}`} disabled={probeBusy} onClick={() => void refreshNetwork()}>
                    Refresh Status
                  </button>
                  <button type="button" className="h-10 rounded-xl bg-primary px-4 text-sm font-semibold text-white disabled:opacity-40" disabled={probeBusy} onClick={() => void refreshNetwork()}>
                    Test Connection
                  </button>
                </div>
              }
            >
              <dl className="space-y-2 text-sm">
                <div className="flex gap-3"><dt className="w-36 shrink-0 text-zinc-500">State</dt><dd className="font-semibold">{status?.state ?? (link.known ? (link.up ? "online" : "offline") : "checking")}</dd></div>
                <div className="flex gap-3"><dt className="w-36 shrink-0 text-zinc-500">Endpoint class</dt><dd className="font-semibold">{status?.kind ?? kind}</dd></div>
                <div className="flex gap-3"><dt className="w-36 shrink-0 text-zinc-500">Configured host</dt><dd className="min-w-0 break-all font-semibold">{redactHost(status?.server)}</dd></div>
                <div className="flex gap-3"><dt className="w-36 shrink-0 text-zinc-500">Activation</dt><dd className="font-semibold">{activation?.activated ? "Activated" : "Not activated"}</dd></div>
              </dl>
              {misconfiguredLoopback ? (
                <p role="alert" className="mt-3 text-sm text-red-700">
                  This production build is pointed at a loopback address. It is not treated as online. Re-activate the register against the Business Pro API.
                </p>
              ) : null}
              {probeNotice ? <p role="status" className="mt-3 text-sm text-zinc-600">{probeNotice}</p> : null}
            </SettingsSection>
            <SettingsSection title="What this means" description="Local sales do not depend on this probe succeeding.">
              <ul className="list-disc space-y-2 ps-5 text-sm text-zinc-600">
                <li>Packaged registers use the activated API URL only. They never silently fall back to localhost.</li>
                <li>Browser preview may use Vite env for development; the Tauri shell ignores that for status.</li>
                <li>A failed probe keeps pending sync queued. It does not reverse payments.</li>
              </ul>
            </SettingsSection>
          </div>
        ) : null}

        {tab === "printer" ? (
          <div className="space-y-4">
            <ReceiptHardwareCard
              sample={sampleReceipt(cashier)}
              refreshToken={hardwareTick}
              canConfigure={canConfigure}
              canManageReceiptLanguage={canManageReceiptLanguage}
              onChangePrinter={() => setPrinterModal(true)}
            />
            {capabilities.enabled.has(Capability.WeighedItems) ? <ScaleSettingsCard /> : null}
            {hardwareNotice ? <p role="status" className="rounded-xl bg-zinc-50 px-4 py-3 text-sm">{hardwareNotice}</p> : null}
            {printerModal ? (
              <PrinterSettingsModal
                sample={sampleReceipt(cashier)}
                canSave={canConfigure}
                onClose={() => {
                  setPrinterModal(false);
                  setHardwareTick((tick) => tick + 1);
                }}
                onSaved={(message) => {
                  setPrinterModal(false);
                  setHardwareNotice(message);
                  setHardwareTick((tick) => tick + 1);
                }}
              />
            ) : null}
          </div>
        ) : null}

        {tab === "offline" ? (
          <div className="grid gap-4 lg:grid-cols-2">
            <SettingsSection title="Offline-first operation" description="Supported operational data stays in SQLite across restarts and network failures.">
              <div className="flex flex-wrap items-center gap-2">
                <SettingsStatus tone="ok">Enabled</SettingsStatus>
                <SettingsSwitch checked disabled onChange={() => undefined} label="Offline operation" />
              </div>
              <p className="mt-3 text-sm text-zinc-600">
                Cash sales and local queues continue while offline. The register never invents online payment confirmation.
              </p>
            </SettingsSection>
            <SettingsSection title="Works offline" description="Existing allocation, payment, and authorization rules still apply.">
              <ul className="list-disc space-y-2 ps-5 text-sm text-zinc-700">
                <li>Cash checkout and local sale snapshots</li>
                <li>PIN unlock from the cached staff directory</li>
                <li>Pending sync, audit, and expense queues</li>
                <li>Register-local printer and drawer settings</li>
              </ul>
            </SettingsSection>
            <SettingsSection title="Requires online authorization" description="These stay blocked or deferred until the API accepts them.">
              <ul className="list-disc space-y-2 ps-5 text-sm text-zinc-700">
                <li>Quotes and server-issued PDF receipts</li>
                <li>Live integrated card confirmation</li>
                <li>Pharmacy sales when the catalogue requires online checks</li>
                <li>Business-wide settings writes managed in Business Pro</li>
              </ul>
            </SettingsSection>
            <SettingsSection title="Session mode" description="The outer shell reports whether this unlock is online or offline.">
              <p className="text-sm font-semibold">{offline ? "Offline unlock" : "Online session"}</p>
              <p className="mt-2 text-sm text-zinc-600">{OFFLINE_NOTICE}</p>
            </SettingsSection>
          </div>
        ) : null}

        {tab === "sync" ? (
          <div className="space-y-4">
            <div className="grid gap-4 lg:grid-cols-2">
              <SettingsSection
                title="Queue health"
                description="Upload uses per-batch idempotency. Download uses the bootstrap cursor. Nothing is discarded on failure."
                action={
                  <button type="button" className="h-10 rounded-xl bg-primary px-4 text-sm font-semibold text-white disabled:opacity-40" disabled={syncBusy} onClick={() => void runSyncNow()}>
                    Sync Now
                  </button>
                }
              >
                <dl className="grid gap-3 text-sm sm:grid-cols-2">
                  <div><dt className="text-zinc-500">Pending</dt><dd className="text-lg font-semibold tabular-nums">{pending}</dd></div>
                  <div><dt className="text-zinc-500">Rejected</dt><dd className="text-lg font-semibold tabular-nums">{rejected}</dd></div>
                  <div><dt className="text-zinc-500">Conflicts</dt><dd className="text-lg font-semibold tabular-nums">{conflicts}</dd></div>
                  <div><dt className="text-zinc-500">Last flush</dt><dd className="font-semibold">{when(lastFlushAt ? lastFlushAt / 1000 : null)}</dd></div>
                </dl>
                {syncNotice ? <p role="status" className="mt-3 text-sm">{syncNotice}</p> : null}
                <button type="button" className={`mt-4 h-10 px-4 ${ui.secondaryAction}`} onClick={() => setSyncCenter(true)}>
                  View Queue
                </button>
              </SettingsSection>
              <SettingsSection title="Automatic behavior" description="These reflect the existing sync engine. Decorative toggles are not invented.">
                <ul className="space-y-2 text-sm text-zinc-700">
                  <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" /> Auto reconnect flush after the API returns</li>
                  <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" /> Periodic flush while online</li>
                  <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" /> Idempotent retries until server acknowledgment</li>
                  <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" /> Rejected and conflict batches retained for Sync Center</li>
                </ul>
              </SettingsSection>
            </div>
            <SettingsSectionCard>
              <SettingsOwnershipBadge>
                Sales and staff outboxes stay on this register until Business Pro acknowledges them. Success is never claimed from a local write alone.
              </SettingsOwnershipBadge>
            </SettingsSectionCard>
          </div>
        ) : null}

        {tab === "data" ? (
          <div className="space-y-4">
            <div className="grid gap-4 lg:grid-cols-2">
              <SettingsSection
                title="Local data & storage"
                description="SQLite holds operational data. Only disposable media cache may be cleared here."
                icon={<Database className="h-4 w-4" aria-hidden="true" />}
              >
                <dl className="space-y-3 text-sm">
                  <div>
                    <dt className="text-zinc-500">Local database (SQLite)</dt>
                    <dd className="mt-1 font-semibold">{storage ? formatBytes(storage.databaseBytes) : inTauri() ? "Reading…" : "Desktop register only"}</dd>
                    {storage && storage.databaseBudgetBytes > 0 ? (
                      <div className="mt-2 h-2 overflow-hidden rounded-full bg-zinc-100">
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{ width: `${Math.min(100, (storage.databaseBytes / storage.databaseBudgetBytes) * 100)}%` }}
                        />
                      </div>
                    ) : null}
                  </div>
                  <div className="flex justify-between gap-3"><dt className="text-zinc-500">Available storage</dt><dd className="font-semibold">{storage ? formatBytes(storage.availableBytes) : "—"}</dd></div>
                  <div className="flex justify-between gap-3"><dt className="text-zinc-500">Sync queue batches</dt><dd className="font-semibold tabular-nums">{pending + rejected + conflicts}</dd></div>
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <dt className="text-zinc-500">Disposable cache</dt>
                      <dd className="font-semibold">{storage ? formatBytes(storage.cacheBytes) : "—"}</dd>
                    </div>
                    <button type="button" className={`h-10 px-4 ${ui.secondaryAction}`} onClick={() => void clearCache()}>
                      Clear Cache
                    </button>
                  </div>
                </dl>
                {storageNotice ? <p role="status" className="mt-3 text-sm">{storageNotice}</p> : null}
              </SettingsSection>

              <SettingsSection
                title="Diagnostics"
                description="Export a redacted support bundle. Secrets are excluded."
                icon={<Activity className="h-4 w-4" aria-hidden="true" />}
                action={
                  <button type="button" className={`h-10 px-4 ${ui.secondaryAction}`} onClick={() => void exportDiagnostics()}>
                    <HardDrive size={14} aria-hidden="true" /> Export
                  </button>
                }
              >
                <ul className="list-disc space-y-2 ps-5 text-sm text-zinc-700">
                  <li>POS version v{version}</li>
                  <li>Business settings: {settingsLoadError ? `error — ${settingsLoadError}` : "loaded or cached"}</li>
                  <li>No passwords, PIN hashes, tokens, or private keys</li>
                  <li>Permissions: {session.user.permissions.includes(Permission.SettingsManage) ? "settings:manage present" : "operator view"}</li>
                </ul>
                {diagNotice ? <p role="status" className="mt-3 text-sm">{diagNotice}</p> : null}
                <button type="button" className={`mt-4 h-10 px-4 ${ui.secondaryAction}`} onClick={() => setSyncCenter(true)}>
                  Open Sync Center
                </button>
              </SettingsSection>
            </div>
          </div>
        ) : null}
      </div>

      {syncCenter ? <SyncCenterModal session={session} onClose={() => setSyncCenter(false)} /> : null}
    </div>
  );
}

function StatusRow({ ok, label, detail }: { ok: boolean; label: string; detail: string }) {
  return (
    <li className="flex items-center justify-between gap-3 rounded-xl border border-zinc-200 px-3 py-2">
      <span className="text-zinc-700">{label}</span>
      <span className={`inline-flex items-center gap-1 text-xs font-semibold ${ok ? "text-emerald-700" : "text-amber-800"}`}>
        {ok ? <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> : null}
        {detail}
      </span>
    </li>
  );
}

/** Show host class without encouraging cashiers to chase loopback URLs. */
function redactHost(server: string | undefined): string {
  if (!server || server.includes("not-activated")) return "Not activated";
  try {
    const url = new URL(server);
    const host = url.hostname.toLowerCase();
    if (host === "localhost" || host === "127.0.0.1" || host === "::1") {
      return import.meta.env.PROD ? "Loopback (misconfigured in production)" : `${url.protocol}//${url.host}`;
    }
    return `${url.protocol}//${url.host}`;
  } catch {
    return "Invalid URL";
  }
}
