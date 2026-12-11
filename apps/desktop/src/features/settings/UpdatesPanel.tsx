import { AxizTabs } from "@ai-pos/ui";
import {
  CheckCircle2,
  Download,
  Monitor,
  RefreshCw,
  ShieldCheck,
  AlertTriangle,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import type { SyncState } from "../../components/shell/syncState";
import { ui } from "../../components/shell/tokens";
import { useAppVersion } from "../../lib/appVersion";
import {
  checkAppUpdateStatus,
  connectivityStatus,
  inTauri,
  installAppUpdate,
  pendingCount,
  probePrinter,
  storageStats,
  type UpdateCheckReport,
} from "../../lib/tauri";
import {
  PLATFORM_UPDATE_FACTS,
  UPDATES_TABS,
  buildComponentRows,
  canInstallFromReport,
  emptyHistoryHonesty,
  formatCheckedAt,
  formatPubDate,
  releaseNotesText,
  statusLabel,
  statusTone,
  type ComponentRow,
  type UpdatesTabId,
} from "./updatesSettings";
import {
  SettingsCard,
  SettingsOwnershipBadge,
  SettingsStatus,
  SettingsSwitch,
} from "./settingsUi";

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function UpdatesPanel({
  offline = false,
  registerStatus = null,
  settingsUpdatedAt,
  entitlementRevision,
}: {
  offline?: boolean;
  registerStatus?: SyncState | null;
  settingsUpdatedAt?: string | null;
  entitlementRevision?: number | null;
}) {
  const version = useAppVersion();
  const [tab, setTab] = useState<UpdatesTabId>("overview");
  const [report, setReport] = useState<UpdateCheckReport | null>(null);
  const [checking, setChecking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [percent, setPercent] = useState<number | null>(null);
  const [confirmInstall, setConfirmInstall] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [components, setComponents] = useState<ComponentRow[]>([]);

  const refreshComponents = useCallback(async () => {
    if (!inTauri()) {
      setComponents(
        buildComponentRows({
          appVersion: version,
          installedVersion: version,
          sqliteOk: null,
          sqliteDetail: "Storage probes run on the desktop register shell.",
          syncOk: null,
          syncDetail: "Sync engine probes run on the desktop register shell.",
          printOk: null,
          printDetail: "Print path probes run on the desktop register shell.",
          apiOk: null,
          apiDetail: "Update feed probes run on the desktop register shell.",
        }),
      );
      return;
    }
    const [storage, pending, printer, link] = await Promise.all([
      storageStats().catch(() => null),
      pendingCount().catch(() => null),
      probePrinter().catch(() => null),
      connectivityStatus().catch(() => null),
    ]);
    setComponents(
      buildComponentRows({
        appVersion: version,
        installedVersion: report?.currentVersion || version,
        sqliteOk: storage != null,
        sqliteDetail: storage
          ? `Database file ${formatBytes(storage.databaseBytes)}; available disk ${formatBytes(storage.availableBytes)}.`
          : "SQLite size could not be read.",
        syncOk: pending != null,
        syncDetail:
          pending == null
            ? "Sync queue count could not be read."
            : `Local sync queue responds (${pending} pending batch${pending === 1 ? "" : "es"}).`,
        printOk: printer == null ? null : printer.configured ? printer.reachable !== false : true,
        printDetail: printer
          ? printer.configured
            ? `Configured queue ${printer.address || "—"}; status ${printer.printerStatus}.`
            : "No receipt printer configured. Print path remains bundled."
          : "Printer probe unavailable.",
        apiOk: link ? link.state === "online" : null,
        apiDetail: link
          ? link.message
          : "Connectivity status unavailable.",
      }),
    );
  }, [report?.currentVersion, version]);

  const runCheck = useCallback(async () => {
    if (!inTauri()) {
      setReport({
        status: "error",
        currentVersion: version,
        update: null,
        message: "Update checks run on the desktop register shell against the activated API host.",
        checkedAt: Math.floor(Date.now() / 1000),
      });
      setNotice("Browser preview cannot reach the Windows update feed.");
      return;
    }
    setChecking(true);
    setNotice(null);
    try {
      const next = await checkAppUpdateStatus();
      setReport(next);
      setNotice(next.message);
    } catch (error) {
      setReport({
        status: "error",
        currentVersion: version,
        update: null,
        message: error instanceof Error ? error.message : String(error),
        checkedAt: Math.floor(Date.now() / 1000),
      });
      setNotice(error instanceof Error ? error.message : String(error));
    } finally {
      setChecking(false);
    }
  }, [version]);

  useEffect(() => {
    void runCheck();
  }, [runCheck]);

  useEffect(() => {
    void refreshComponents();
  }, [refreshComponents, report?.status]);

  useEffect(() => {
    if (!inTauri()) return;
    let stop = () => {};
    void import("@tauri-apps/api/event").then(async ({ listen }) => {
      const unlisten = await listen<{ percent: number }>("update-progress", (event) => {
        setPercent(event.payload.percent);
      });
      stop = unlisten;
    });
    return () => stop();
  }, []);

  const startInstall = async () => {
    if (!canInstallFromReport(report, busy)) return;
    setConfirmInstall(false);
    setBusy(true);
    setPercent(0);
    setNotice(null);
    try {
      await installAppUpdate();
    } catch (error) {
      setBusy(false);
      setPercent(null);
      setNotice(error instanceof Error ? error.message : "The update could not be installed.");
    }
  };

  const displayStatus = checking ? "checking" : busy ? (percent != null ? "downloading" : "installing") : report?.status;
  const offer = report?.update;
  const upToDate = report?.status === "up_to_date";
  const available = report?.status === "available";

  return (
    <div className="space-y-4" data-settings-updates>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SettingsOwnershipBadge>
          Software releases, signing, and rollout policy are platform-managed. This register checks the trusted feed and never uploads packages or keys.
        </SettingsOwnershipBadge>
        <SettingsStatus tone={statusTone(displayStatus)}>{statusLabel(displayStatus)}</SettingsStatus>
      </div>

      <AxizTabs
        ariaLabel="Updates sections"
        tabs={UPDATES_TABS.map((item) => ({ id: item.id, label: item.label }))}
        activeTab={tab}
        onChange={(id) => setTab(id as UpdatesTabId)}
        controls="updates-panel"
      />

      <div id="updates-panel" role="tabpanel" className="space-y-4">
        {tab === "overview" ? (
          <>
            <div className="grid gap-4 lg:grid-cols-2">
              <SettingsCard
                icon={<Monitor className="h-4 w-4" aria-hidden="true" />}
                title="Current version"
                description="Installed package version used for update comparison."
                action={<SettingsStatus tone={upToDate ? "ok" : available ? "warn" : statusTone(report?.status)}>{upToDate ? "Up to date" : available ? "Update available" : statusLabel(report?.status)}</SettingsStatus>}
              >
                <p className="text-3xl font-semibold tracking-tight text-zinc-900">v{report?.currentVersion || version}</p>
                <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                  <div><dt className="text-zinc-500">Display version</dt><dd className="font-semibold">v{version}</dd></div>
                  <div><dt className="text-zinc-500">Feed publish date</dt><dd className="font-semibold">{formatPubDate(offer?.pubDate)}</dd></div>
                  <div><dt className="text-zinc-500">Last check</dt><dd className="font-semibold">{formatCheckedAt(report?.checkedAt)}</dd></div>
                  <div><dt className="text-zinc-500">Channel</dt><dd className="font-semibold">Platform release feed</dd></div>
                </dl>
              </SettingsCard>

              <SettingsCard
                icon={<ShieldCheck className="h-4 w-4" aria-hidden="true" />}
                title="Update status"
                description="Trusted feed only. Packages are verified by SHA-256 before the silent installer runs."
              >
                <ul className="space-y-2 text-sm">
                  {components.slice(0, 3).map((row) => (
                    <li key={row.id} className="flex items-center justify-between gap-3 rounded-xl border border-zinc-100 px-3 py-2">
                      <span>{row.label} · {row.version}</span>
                      <span className={`inline-flex items-center gap-1 text-xs font-semibold ${row.health === "ok" ? "text-emerald-700" : "text-amber-800"}`}>
                        {row.health === "ok" ? <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> : <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />}
                        {row.healthLabel}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-sm text-zinc-600">{report?.message || "Checking the release feed…"}</p>
              </SettingsCard>

              <SettingsCard
                title="Check for updates"
                description="Uses GET /api/v1/downloads/latest.json on the activated API host."
                action={
                  <button type="button" className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-white disabled:opacity-40" disabled={checking || busy} onClick={() => void runCheck()}>
                    <RefreshCw size={14} aria-hidden="true" /> Check Now
                  </button>
                }
              >
                {offline || report?.status === "offline" ? (
                  <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">Update checks require connectivity. Checkout and local queues keep working offline.</p>
                ) : available ? (
                  <p className="rounded-xl bg-primary/10 px-3 py-2 text-sm text-zinc-800">
                    Version <strong>{offer?.version}</strong> is available. Download starts only after you confirm. The register restarts when the silent installer launches.
                  </p>
                ) : (
                  <p className="rounded-xl bg-zinc-50 px-3 py-2 text-sm text-zinc-700">You are using the latest published installer for this host, or no feed entry is published yet.</p>
                )}
                {percent != null ? <p className="mt-3 text-sm font-medium tabular-nums">Downloading… {percent}%</p> : null}
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    className={`h-11 px-4 ${ui.secondaryAction}`}
                    disabled={!available || busy}
                    onClick={() => setTab("notes")}
                  >
                    View release notes
                  </button>
                  <button
                    type="button"
                    className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40"
                    disabled={!canInstallFromReport(report, busy)}
                    onClick={() => setConfirmInstall(true)}
                  >
                    <Download size={14} aria-hidden="true" /> Download &amp; Install
                  </button>
                </div>
                {confirmInstall ? (
                  <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
                    <p className="font-semibold">Install version {offer?.version}?</p>
                    <p className="mt-1">Do not install during an active sale, payment, or kitchen operation. Pending SQLite sync queues stay on disk. The app exits after the verified installer starts.</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button type="button" className="h-10 rounded-xl bg-primary px-4 text-sm font-semibold text-white" onClick={() => void startInstall()}>
                        Confirm install
                      </button>
                      <button type="button" className={`h-10 px-4 ${ui.secondaryAction}`} onClick={() => setConfirmInstall(false)}>
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : null}
              </SettingsCard>

              <SettingsCard title="Update preferences" description="Platform behaviour on this register. These switches are informational — not local inventable settings.">
                <ul className="space-y-3">
                  {PLATFORM_UPDATE_FACTS.map((fact) => (
                    <li key={fact.id} className="flex items-start justify-between gap-3 rounded-xl border border-zinc-100 bg-zinc-50 px-3 py-2.5">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-zinc-900">{fact.label}</p>
                        <p className="mt-0.5 text-[0.6875rem] leading-snug text-zinc-500">{fact.hint}</p>
                      </div>
                      <SettingsSwitch label={fact.label} checked={fact.enabled} disabled onChange={() => undefined} />
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-xs text-zinc-500">Release channel and install time windows are not configurable on the register. Rollout stays with Super Admin release infrastructure.</p>
              </SettingsCard>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <SettingsCard title="Latest release notes" description="From the verified feed when present.">
                <p className="text-sm font-semibold">v{offer?.version || report?.currentVersion || version}</p>
                <p className="mt-1 text-xs text-zinc-500">{formatPubDate(offer?.pubDate)}</p>
                <pre className="mt-3 whitespace-pre-wrap rounded-xl bg-zinc-50 px-3 py-3 text-sm text-zinc-700">{releaseNotesText(offer, report?.status)}</pre>
              </SettingsCard>
              <SettingsCard title="Update history" description="Register-local installer history is not stored.">
                <p className="text-sm text-zinc-600">{emptyHistoryHonesty()}</p>
                <p className="mt-3 text-xs text-zinc-500">Rollback is not offered — no verified rollback command exists on this register.</p>
              </SettingsCard>
            </div>
          </>
        ) : null}

        {tab === "components" ? (
          <SettingsCard title="System components" description="Only components that can be probed are marked healthy. Sync and print are bundled modules, not separate installers.">
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {components.map((row) => (
                <li key={row.id} className="rounded-xl border border-zinc-200 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-zinc-900">{row.label}</p>
                    <SettingsStatus tone={row.health === "ok" ? "ok" : row.health === "unknown" ? "neutral" : "warn"}>{row.healthLabel}</SettingsStatus>
                  </div>
                  <p className="mt-1 text-xs font-semibold tabular-nums text-zinc-700">{row.version}</p>
                  <p className="mt-2 text-[0.6875rem] leading-snug text-zinc-500">{row.detail}</p>
                </li>
              ))}
            </ul>
            <button type="button" className={`mt-4 h-10 px-4 ${ui.secondaryAction}`} onClick={() => void refreshComponents()}>
              Refresh component probes
            </button>
          </SettingsCard>
        ) : null}

        {tab === "notes" ? (
          <SettingsCard title="Release notes" description="Notes come from the trusted latest.json feed. Empty notes are not filled with invented changes.">
            <dl className="grid gap-2 text-sm sm:grid-cols-2">
              <div><dt className="text-zinc-500">Installed</dt><dd className="font-semibold">v{report?.currentVersion || version}</dd></div>
              <div><dt className="text-zinc-500">Feed version</dt><dd className="font-semibold">{offer?.version ? `v${offer.version}` : "—"}</dd></div>
              <div><dt className="text-zinc-500">Published</dt><dd className="font-semibold">{formatPubDate(offer?.pubDate)}</dd></div>
              <div><dt className="text-zinc-500">Checksum</dt><dd className="break-all font-mono text-xs">{offer?.sha256 || "—"}</dd></div>
            </dl>
            <pre className="mt-4 whitespace-pre-wrap rounded-xl bg-zinc-50 px-4 py-3 text-sm text-zinc-700">{releaseNotesText(offer, report?.status)}</pre>
          </SettingsCard>
        ) : null}

        {tab === "policy" ? (
          <div className="grid gap-4 lg:grid-cols-2">
            <SettingsCard title="Ownership" description="Platform release infrastructure is authoritative.">
              <ul className="list-disc space-y-2 ps-5 text-sm text-zinc-700">
                <li>Super Admin publishes signed Windows installers and the latest.json feed.</li>
                <li>POS downloads only from the activated API host path in that feed.</li>
                <li>SHA-256 must match before the silent NSIS installer starts.</li>
                <li>This register never uploads packages, signing keys, or rollout policies.</li>
              </ul>
            </SettingsCard>
            <SettingsCard title="Offline-first" description="Update server outages must not block checkout.">
              <ul className="list-disc space-y-2 ps-5 text-sm text-zinc-700">
                <li>Failed checks leave the installed build running.</li>
                <li>Pending sync queues and sales data are not deleted for updates.</li>
                <li>Checks resume automatically after reconnect (existing background watcher).</li>
              </ul>
              {registerStatus ? <p className="mt-3 text-xs text-zinc-500">{registerStatus.label}. {registerStatus.title}</p> : null}
            </SettingsCard>
          </div>
        ) : null}

        <SettingsCard title="Synchronization & ownership">
          <dl className="grid gap-3 text-sm sm:grid-cols-3">
            <div><dt className="text-zinc-500">Config revision</dt><dd className="font-semibold">{entitlementRevision && entitlementRevision > 0 ? `r${entitlementRevision}` : "—"}</dd></div>
            <div><dt className="text-zinc-500">Ownership</dt><dd className="font-semibold">Platform (Authoritative)</dd></div>
            <div><dt className="text-zinc-500">Business settings synced</dt><dd className="font-semibold">{settingsUpdatedAt ? formatCheckedAt(Math.floor(new Date(settingsUpdatedAt).getTime() / 1000)) : "—"}</dd></div>
          </dl>
          <p className="mt-3 text-xs text-zinc-500">Software update delivery is separate from sales synchronization. Business settings timestamps above are not installer history.</p>
        </SettingsCard>

        {notice ? <p role="status" className="rounded-xl bg-zinc-50 px-4 py-3 text-sm text-zinc-700">{notice}</p> : null}
      </div>
    </div>
  );
}
