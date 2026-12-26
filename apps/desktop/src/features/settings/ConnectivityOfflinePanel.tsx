import { Capability } from "@ai-pos/shared-types";
import {
  HardDrive,
  RefreshCw,
  Wifi,
  WifiOff,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import type { SyncState } from "../../components/shell/syncState";
import { terminal } from "../../config/terminal";
import { useAppVersion } from "../../lib/appVersion";
import { useCapabilities } from "../../lib/capabilities";
import {
  clearDisposableCache,
  conflictCount,
  connectivityStatus,
  exportRegisterDiagnostics,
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
import { PrinterSettingsModal } from "../printing/PrinterSettingsModal";
import { ReceiptHardwareCard } from "../printing/ReceiptHardwareCard";
import { sampleReceipt } from "../printing/saleReceipt";
import { SyncCenterModal } from "../sync/SyncCenterModal";
import { linkSnapshot, requestRegisterSync, subscribeLink, syncReportSnapshot } from "../sync/autoReconnect";
import { endpointKind, OFFLINE_NOTICE } from "../sync/connectivity";
import { ScaleSettingsCard } from "./ScaleSettingsCard";
import {
  CONNECTIVITY_TABS,
  connectivityTab,
  settingsLocation,
  type ConnectivityTab,
} from "./settingsRoutes";
import {
  DataDiagnosticsPage,
  RegisterSettingsActionBar,
  RegisterSettingsCard,
  RegisterSettingsErrorState,
  RegisterSettingsFootnote,
  RegisterSettingsHealthRow,
  RegisterSettingsKeyValueList,
  RegisterSettingsLayout,
  RegisterSettingsMetric,
  RegisterSettingsNavCard,
  RegisterSettingsOutlineButton,
  RegisterSettingsPageHeader,
  RegisterSettingsPrimaryButton,
  RegisterSettingsSecondaryButton,
  RegisterSettingsSection,
  RegisterSettingsStatus,
  RegisterSettingsTabs,
  formatRegisterBytes,
  formatRegisterWhen,
  redactRegisterHost,
} from "./registerSettings";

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
  const [storageLoading, setStorageLoading] = useState(false);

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
      setStorageLoading(false);
      return;
    }
    setStorageLoading(true);
    try {
      setStorage(await storageStats());
    } catch {
      setStorage(null);
    } finally {
      setStorageLoading(false);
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
      await requestRegisterSync({ force: true });
      const report = syncReportSnapshot();
      setLastFlushAt(Date.now());
      setSyncNotice(report.message || `Applied ${report.applied}. Pending ${report.pending}.`);
      await refreshQueues();
    } catch (error) {
      setSyncNotice(error instanceof Error ? error.message : String(error));
    } finally {
      setSyncBusy(false);
    }
  };

  const online = status?.state === "online" || (status == null && link.known && link.up);
  const kind = status?.kind ?? endpointKind(status?.server ?? "", import.meta.env.PROD);
  const misconfiguredLoopback = kind === "insecure" && import.meta.env.PROD;
  const printerLine = printer?.configured
    ? `${printer.address || "Printer"} · ${printer.printerStatus || "unknown"}`
    : "Receipt printer not configured";
  const networkTone = misconfiguredLoopback ? "danger" : online ? "ok" : offline || !online ? "warn" : "neutral";
  const networkLabel = misconfiguredLoopback
    ? "Misconfigured"
    : online
      ? "Online"
      : offline
        ? "Offline session"
        : "Offline";

  return (
    <RegisterSettingsLayout>
      <RegisterSettingsTabs activeTab={tab} onChange={chooseTab} />

      <div id="register-settings-panel" role="tabpanel" className="space-y-4">
        {tab === "overview" ? (
          <>
            <div className="grid gap-4 lg:grid-cols-2">
              <RegisterSettingsNavCard
                title="Network"
                status={<RegisterSettingsStatus tone={networkTone}>{networkLabel}</RegisterSettingsStatus>}
                detail={status?.message ?? link.message ?? "API reachability for this register."}
                actionLabel="Open Network"
                onOpen={() => chooseTab("network")}
              />
              <RegisterSettingsNavCard
                title="Printer & Drawer"
                status={
                  <RegisterSettingsStatus tone={printer?.configured ? "ok" : "warn"}>
                    {printer?.configured ? "Configured" : "Not configured"}
                  </RegisterSettingsStatus>
                }
                detail={printerLine}
                actionLabel="Open Printer & Drawer"
                onOpen={() => chooseTab("printer")}
              />
              <RegisterSettingsNavCard
                title="Offline Mode"
                status={<RegisterSettingsStatus tone="ok">Ready</RegisterSettingsStatus>}
                detail="Supported sales stay in SQLite when the API is unreachable."
                actionLabel="Open Offline Mode"
                onOpen={() => chooseTab("offline")}
              />
              <RegisterSettingsNavCard
                title="Synchronization"
                status={
                  <RegisterSettingsStatus tone={rejected + conflicts > 0 ? "warn" : pending > 0 ? "busy" : "ok"}>
                    {rejected + conflicts > 0 ? "Needs attention" : pending > 0 ? `${pending} pending` : "Clear"}
                  </RegisterSettingsStatus>
                }
                detail={`Pending ${pending} · Needs attention ${rejected} · Conflicts ${conflicts}`}
                actionLabel="Open Synchronization"
                onOpen={() => chooseTab("sync")}
              />
            </div>
            {(settingsLoadError || (storage && storage.databaseBudgetBytes > 0 && storage.databaseBytes / storage.databaseBudgetBytes > 0.85)) ? (
              <RegisterSettingsSection title="Data warnings" icon={<HardDrive className="h-4 w-4" aria-hidden="true" />}>
                {settingsLoadError ? (
                  <RegisterSettingsErrorState>Business settings: {settingsLoadError}</RegisterSettingsErrorState>
                ) : null}
                {storage && storage.databaseBudgetBytes > 0 && storage.databaseBytes / storage.databaseBudgetBytes > 0.85 ? (
                  <p role="status" className="text-sm text-amber-800">
                    Local SQLite is using most of its budget ({formatRegisterBytes(storage.databaseBytes)}).
                  </p>
                ) : null}
                <RegisterSettingsActionBar>
                  <RegisterSettingsSecondaryButton onClick={() => chooseTab("data")}>
                    Open Data & Diagnostics
                  </RegisterSettingsSecondaryButton>
                </RegisterSettingsActionBar>
              </RegisterSettingsSection>
            ) : null}
            <RegisterSettingsFootnote>
              Hardware stays on this register. Receipt language and business policies sync with Business Pro
              {entitlementRevision && entitlementRevision > 0 ? ` · config v${entitlementRevision}` : ""}
              {settingsUpdatedAt ? ` · settings ${formatRegisterWhen(settingsUpdatedAt)}` : ""}
              {registerStatus ? ` · ${registerStatus.label}` : ""}.
            </RegisterSettingsFootnote>
          </>
        ) : null}

        {tab === "network" ? (
          <>
            <RegisterSettingsPageHeader
              icon={Wifi}
              title="Network"
              hint="Reachability of this register’s activated API host."
              status={<RegisterSettingsStatus tone={networkTone}>{networkLabel}</RegisterSettingsStatus>}
              action={
                <RegisterSettingsPrimaryButton disabled={probeBusy} onClick={() => void refreshNetwork()}>
                  {probeBusy ? "Testing…" : "Test connection"}
                </RegisterSettingsPrimaryButton>
              }
            />
            <div className="grid gap-4 lg:grid-cols-2">
              <RegisterSettingsSection title="Connection">
                <RegisterSettingsKeyValueList
                  rows={[
                    {
                      label: "State",
                      value: status?.state ?? (link.known ? (link.up ? "online" : "offline") : "checking"),
                    },
                    { label: "Endpoint class", value: status?.kind ?? kind },
                    { label: "Configured host", value: redactRegisterHost(status?.server) },
                    { label: "Activation", value: activation?.activated ? "Activated" : "Not activated" },
                    { label: "Last check", value: probeNotice || "—" },
                  ]}
                />
                {misconfiguredLoopback ? (
                  <RegisterSettingsErrorState>
                    This production build points at a loopback address. Re-activate against the Business Pro API.
                  </RegisterSettingsErrorState>
                ) : null}
              </RegisterSettingsSection>
              <RegisterSettingsSection title="Diagnostics">
                <ul className="space-y-2">
                  <RegisterSettingsHealthRow
                    ok={!misconfiguredLoopback && online}
                    label="API reachability"
                    detail={misconfiguredLoopback ? "Loopback blocked" : online ? "Reachable" : "Unreachable"}
                  />
                  <RegisterSettingsHealthRow
                    ok={activation?.activated === true}
                    label="Register activation"
                    detail={activation?.activated ? "Activated" : "Not activated"}
                  />
                  <RegisterSettingsHealthRow
                    ok={!offline}
                    label="Session mode"
                    detail={offline ? "Offline unlock" : "Online session"}
                  />
                </ul>
                <RegisterSettingsActionBar>
                  <RegisterSettingsSecondaryButton
                    ariaLabel="Refresh status"
                    title="Refresh status"
                    disabled={probeBusy}
                    onClick={() => void refreshNetwork()}
                  >
                    <RefreshCw className={`h-4 w-4 ${probeBusy ? "animate-spin" : ""}`} aria-hidden="true" />
                    Refresh
                  </RegisterSettingsSecondaryButton>
                </RegisterSettingsActionBar>
              </RegisterSettingsSection>
            </div>
            <RegisterSettingsFootnote>
              Packaged registers never silently fall back to localhost. A failed probe keeps sync queued; it does not reverse payments.
            </RegisterSettingsFootnote>
          </>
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
            {hardwareNotice ? (
              <p role="status" className="rounded-xl bg-zinc-50 px-4 py-3 text-sm">
                {hardwareNotice}
              </p>
            ) : null}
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
          <>
            <RegisterSettingsPageHeader
              icon={WifiOff}
              title="Offline Mode"
              hint="Capability summary for this register — not a network or sync dashboard."
              status={<RegisterSettingsStatus tone="ok">Enabled</RegisterSettingsStatus>}
            />
            <div className="grid gap-4 lg:grid-cols-2">
              <RegisterSettingsSection title="Available offline">
                <ul className="list-disc space-y-1.5 ps-5 text-sm text-zinc-700">
                  <li>Cash checkout and local sale snapshots</li>
                  <li>Customers, suppliers, tables, and open tabs saved in SQLite</li>
                  <li>PIN unlock from the cached staff directory</li>
                  <li>Pending sync, audit, and expense queues</li>
                  <li>Register-local printer and drawer settings</li>
                </ul>
              </RegisterSettingsSection>
              <RegisterSettingsSection title="Requires online authorization">
                <ul className="list-disc space-y-1.5 ps-5 text-sm text-zinc-700">
                  <li>Quotes and server-issued PDF receipts</li>
                  <li>Live integrated card confirmation</li>
                  <li>Pharmacy sales when the catalogue requires online checks</li>
                  <li>Business-wide settings writes in Business Pro</li>
                </ul>
              </RegisterSettingsSection>
            </div>
            <RegisterSettingsCard>
              <RegisterSettingsKeyValueList
                rows={[
                  { label: "Local persistence", value: "SQLite on this register" },
                  { label: "Session", value: offline ? "Offline unlock" : "Online session" },
                  { label: "Restriction", value: OFFLINE_NOTICE },
                ]}
              />
            </RegisterSettingsCard>
          </>
        ) : null}

        {tab === "sync" ? (
          <>
            <RegisterSettingsPageHeader
              icon={RefreshCw}
              title="Synchronization"
              hint="Upload and download stay separate. Success waits for server acknowledgment."
              status={
                <RegisterSettingsStatus tone={rejected + conflicts > 0 ? "warn" : pending > 0 ? "busy" : "ok"}>
                  {rejected + conflicts > 0 ? "Attention" : pending > 0 ? "Pending" : "Clear"}
                </RegisterSettingsStatus>
              }
              action={
                <RegisterSettingsPrimaryButton disabled={syncBusy} onClick={() => void runSyncNow()}>
                  {syncBusy ? "Syncing…" : "Sync now"}
                </RegisterSettingsPrimaryButton>
              }
            />
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <RegisterSettingsMetric label="Pending" value={pending} tone={pending > 0 ? "warn" : "ok"} />
              <RegisterSettingsMetric label="Needs attention" value={rejected} tone={rejected > 0 ? "danger" : "neutral"} />
              <RegisterSettingsMetric label="Conflicts" value={conflicts} tone={conflicts > 0 ? "danger" : "neutral"} />
              <RegisterSettingsMetric label="Last upload" value={formatRegisterWhen(lastFlushAt ? lastFlushAt / 1000 : null)} />
            </div>
            {syncNotice ? (
              <p role="status" className="rounded-xl bg-zinc-50 px-4 py-3 text-sm">
                {syncNotice}
              </p>
            ) : null}
            <RegisterSettingsSection title="Queue actions">
              <RegisterSettingsKeyValueList
                rows={[
                  { label: "Auto reconnect", value: "Flush after API returns" },
                  { label: "Periodic flush", value: "While online" },
                  { label: "Retries", value: "Idempotent until acknowledgment" },
                ]}
              />
              <RegisterSettingsActionBar>
                <RegisterSettingsSecondaryButton onClick={() => setSyncCenter(true)}>Sync log</RegisterSettingsSecondaryButton>
                <RegisterSettingsOutlineButton onClick={() => setSyncCenter(true)}>Inspect errors</RegisterSettingsOutlineButton>
              </RegisterSettingsActionBar>
            </RegisterSettingsSection>
            <RegisterSettingsFootnote>
              Outboxes stay on this register until Business Pro acknowledges them. No force-sync or queue deletion here.
            </RegisterSettingsFootnote>
          </>
        ) : null}

        {tab === "data" ? (
          <DataDiagnosticsPage
            storage={storage}
            storageLoading={storageLoading}
            desktopOnly={!inTauri()}
            syncQueueBatches={pending}
            version={version}
            settingsLoadError={settingsLoadError}
            session={session}
            onClearCache={async () => {
              if (!inTauri()) {
                throw new Error("Cache clearing runs on the desktop register shell.");
              }
              const result = await clearDisposableCache();
              await refreshStorage();
              return result;
            }}
            onExport={async () => {
              if (!inTauri()) {
                throw new Error("Diagnostics export runs on the desktop register shell.");
              }
              return exportRegisterDiagnostics();
            }}
            onOpenSyncCenter={() => setSyncCenter(true)}
          />
        ) : null}
      </div>

      {syncCenter ? <SyncCenterModal session={session} onClose={() => setSyncCenter(false)} /> : null}
    </RegisterSettingsLayout>
  );
}
