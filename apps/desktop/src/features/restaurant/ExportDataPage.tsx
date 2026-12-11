import { Download, CalendarClock, Cloud, Clock3, DownloadCloud, Layers, Settings2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { DataTable, type DataTableColumn } from "../../components/DataTable";
import { terminal } from "../../config/terminal";
import { RetailRequestError, retailCall } from "../../lib/retailClient";
import {
  SettingsCard,
  SettingsField,
  SettingsFormGrid,
  SettingsOwnershipBadge,
  SettingsSelect,
  SettingsStatus,
  SettingsSwitch,
  SettingsTextInput,
} from "../settings/settingsUi";

export type ExportKind = "sales" | "customers";

export interface ExportHistoryRow {
  id: string;
  fileName: string;
  dataset: string;
  exportedOn: string;
  recordCount: number;
  format: "json";
  status: "completed" | "failed";
  error?: string;
  scope: string;
}

const HISTORY_KEY = "ai-pos.export-history.v1";
const HISTORY_LIMIT = 20;

export function saveJson(name: string, value: unknown) {
  const blob = new Blob([JSON.stringify(value, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

export function exportPath(kind: ExportKind, storeId: string | null): string {
  const base = kind === "sales" ? "/api/v1/sales?limit=200" : "/api/v1/customers?limit=200";
  if (kind === "sales" && storeId) return `${base}&branch_id=${encodeURIComponent(storeId)}`;
  return base;
}

export function buildExportPayload(kind: ExportKind, rows: unknown[], scope: string) {
  return {
    export_version: 1,
    generated_at: new Date().toISOString(),
    scope,
    module: kind,
    format: "json" as const,
    completeness: "authorized_api_page" as const,
    record_count: rows.length,
    records: rows,
  };
}

function readHistory(): ExportHistoryRow[] {
  try {
    const raw = sessionStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ExportHistoryRow[];
    return Array.isArray(parsed) ? parsed.slice(0, HISTORY_LIMIT) : [];
  } catch {
    return [];
  }
}

function writeHistory(rows: ExportHistoryRow[]) {
  try {
    sessionStorage.setItem(HISTORY_KEY, JSON.stringify(rows.slice(0, HISTORY_LIMIT)));
  } catch {
    /* ignore quota */
  }
}

function QuickButton({
  label,
  disabled,
  busy,
  onClick,
}: {
  label: string;
  disabled?: boolean;
  busy?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled || busy}
      onClick={onClick}
      className="flex min-w-[6.5rem] flex-1 flex-col items-center gap-2 rounded-xl border border-zinc-200 bg-white px-3 py-3 text-center transition hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50"
    >
      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
        <DownloadCloud className="h-4 w-4" aria-hidden="true" />
      </span>
      <span className="text-xs font-semibold text-zinc-900">{busy ? "Preparing…" : label}</span>
    </button>
  );
}

function ScopeChip({ label, checked, available }: { label: string; checked: boolean; available: boolean }) {
  return (
    <label className={`flex min-w-0 items-center gap-2 rounded-xl border px-3 py-2 text-sm ${available ? "border-zinc-200 bg-white text-zinc-900" : "border-zinc-100 bg-zinc-50 text-zinc-400"}`}>
      <input type="checkbox" checked={checked && available} disabled readOnly className="accent-primary" />
      <span className="min-w-0 font-medium">{label}</span>
      {!available ? <span className="ms-auto text-[0.6875rem]">Unavailable</span> : null}
    </label>
  );
}

/** Branch scope is the signed-in user's store. A user with no store receives the tenant list the API already allows. */
export function ExportDataPage({
  storeId,
  canCustomers,
  offline = false,
  settingsUpdatedAt,
}: {
  storeId: string | null;
  canCustomers: boolean;
  offline?: boolean;
  settingsUpdatedAt?: string | null;
}) {
  const [busy, setBusy] = useState<ExportKind | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dataset, setDataset] = useState<ExportKind>("sales");
  const [history, setHistory] = useState<ExportHistoryRow[]>(() => readHistory());
  const activation = terminal();
  const scope = storeId ? `branch ${storeId}` : "every branch this sign-in may see";
  const syncTone = offline ? "warn" : "ok";
  const syncLabel = offline ? "Offline" : "Synced with Business Pro";

  useEffect(() => {
    if (dataset === "customers" && !canCustomers) setDataset("sales");
  }, [canCustomers, dataset]);

  const historyColumns: DataTableColumn<ExportHistoryRow>[] = useMemo(
    () => [
      {
        id: "file",
        header: "File name",
        cell: (row) => (
          <span className="inline-flex items-center gap-2 font-semibold text-zinc-900">
            <Download className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            {row.fileName}
          </span>
        ),
      },
      { id: "data", header: "Data", cell: (row) => row.dataset },
      { id: "when", header: "Exported on", cell: (row) => <span className="tabular-nums text-xs">{row.exportedOn.replace("T", " ").slice(0, 19)}</span> },
      {
        id: "size",
        header: "Records",
        align: "right",
        cell: (row) => <span className="tabular-nums">{row.recordCount}</span>,
      },
      {
        id: "status",
        header: "Status",
        cell: (row) =>
          row.status === "completed" ? (
            <SettingsStatus tone="ok">Completed</SettingsStatus>
          ) : (
            <SettingsStatus tone="danger">Failed</SettingsStatus>
          ),
      },
    ],
    [],
  );

  const pushHistory = useCallback((row: ExportHistoryRow) => {
    setHistory((current) => {
      const next = [row, ...current].slice(0, HISTORY_LIMIT);
      writeHistory(next);
      return next;
    });
  }, []);

  const run = useCallback(
    async (kind: ExportKind) => {
      if (busy) return;
      if (kind === "customers" && !canCustomers) {
        setError("Customer export needs customers:manage on this sign-in.");
        return;
      }
      if (offline) {
        setError("Export needs a connection. Local SQLite sales/customer dumps are not available from this screen.");
        return;
      }
      setBusy(kind);
      setNotice(null);
      setError(null);
      const stamp = new Date().toISOString();
      const fileName = `${kind}-${stamp.slice(0, 19).replace(/[:T]/g, "-")}.json`;
      try {
        const rows = await retailCall<unknown[]>("GET", exportPath(kind, storeId));
        const payload = buildExportPayload(kind, rows, scope);
        saveJson(fileName, payload);
        pushHistory({
          id: `${kind}-${stamp}`,
          fileName,
          dataset: kind === "sales" ? "Sales & bills" : "Customers",
          exportedOn: stamp,
          recordCount: rows.length,
          format: "json",
          status: "completed",
          scope,
        });
        setNotice(
          `${rows.length} ${kind} records downloaded as JSON (latest authorized page, max 200). Not a database backup or Excel file.`,
        );
      } catch (caught) {
        const offlineError = caught instanceof RetailRequestError && caught.offline;
        const message = offlineError
          ? "Export needs a connection."
          : caught instanceof Error
            ? caught.message
            : "The export was refused.";
        setError(message);
        pushHistory({
          id: `${kind}-${stamp}`,
          fileName,
          dataset: kind === "sales" ? "Sales & bills" : "Customers",
          exportedOn: stamp,
          recordCount: 0,
          format: "json",
          status: "failed",
          error: message,
          scope,
        });
      } finally {
        setBusy(null);
      }
    },
    [busy, canCustomers, offline, pushHistory, scope, storeId],
  );

  return (
    <div className="flex min-w-0 flex-col gap-4" data-settings-export-data>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SettingsOwnershipBadge>
          Exports use the same authorized APIs as Business Pro lists. Files stay on this register; they are not broadcast to other tills.
        </SettingsOwnershipBadge>
        <SettingsStatus tone={syncTone}>{syncLabel}</SettingsStatus>
      </div>

      <SettingsCard
        icon={<DownloadCloud className="h-4 w-4" aria-hidden="true" />}
        title="Quick export"
        description="One-click downloads for datasets this sign-in may export."
      >
        <div className="flex min-w-0 flex-wrap gap-2">
          <QuickButton label="Sales" busy={busy === "sales"} disabled={busy !== null || offline} onClick={() => void run("sales")} />
          {canCustomers ? (
            <QuickButton
              label="Customers"
              busy={busy === "customers"}
              disabled={busy !== null || offline}
              onClick={() => void run("customers")}
            />
          ) : null}
          <QuickButton label="Products" disabled onClick={() => undefined} />
          <QuickButton label="Inventory" disabled onClick={() => undefined} />
          <QuickButton label="Purchases" disabled onClick={() => undefined} />
          <QuickButton label="Stock movements" disabled onClick={() => undefined} />
        </div>
        <p className="mt-3 text-xs text-zinc-500">Unavailable shortcuts stay disabled until a tested exporter exists. Products use Inventory → catalogue workbook, not this screen.</p>
      </SettingsCard>

      <div className="grid min-w-0 gap-4 xl:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-4">
          <SettingsCard
            icon={<Settings2 className="h-4 w-4" aria-hidden="true" />}
            title="Export configuration"
            description="Dataset, format and authorized scope for this sign-in."
          >
            <SettingsFormGrid>
              <SettingsField label="Data to export" required>
                <SettingsSelect
                  value={dataset}
                  disabled={busy !== null}
                  onChange={(value) => setDataset(value as ExportKind)}
                  options={[
                    { value: "sales", label: "Sales & bills" },
                    ...(canCustomers ? [{ value: "customers" as const, label: "Customers" }] : []),
                  ]}
                />
              </SettingsField>
              <SettingsField label="File format" required hint="JSON only. Excel is not offered for these lists.">
                <SettingsSelect
                  readOnly
                  value="json"
                  options={[{ value: "json", label: "JSON (.json)" }]}
                />
              </SettingsField>
              <SettingsField label="Date range" hint="Sales list returns the latest authorized page (max 200). No server date filter on this endpoint.">
                <SettingsTextInput value="Latest authorized page" readOnly />
              </SettingsField>
              <SettingsField label="Branch / location">
                <SettingsTextInput value={storeId ? `This branch (${storeId.slice(0, 8)}…)` : "All branches this sign-in may see"} readOnly />
              </SettingsField>
              <SettingsField label="Register / terminal">
                <SettingsTextInput value={activation?.register_code?.trim() || "Not tied to a register filter"} readOnly />
              </SettingsField>
              <SettingsField label="Completeness label">
                <SettingsTextInput value="authorized_api_page" readOnly />
              </SettingsField>
            </SettingsFormGrid>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <label className="flex items-center gap-2 text-sm text-zinc-600">
                <input type="checkbox" checked disabled readOnly className="accent-primary" /> Include saved sale totals
              </label>
              <label className="flex items-center gap-2 text-sm text-zinc-600">
                <input type="checkbox" checked={dataset === "customers"} disabled readOnly className="accent-primary" /> Include customer balances
              </label>
              <label className="flex items-center gap-2 text-sm text-zinc-400">
                <input type="checkbox" checked={false} disabled readOnly /> Include payment breakdown (not a separate export)
              </label>
              <label className="flex items-center gap-2 text-sm text-zinc-400">
                <input type="checkbox" checked={false} disabled readOnly /> Compress file (ZIP) — unavailable
              </label>
            </div>
            <button
              type="button"
              disabled={busy !== null || offline}
              onClick={() => void run(dataset)}
              className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              {busy ? "Preparing…" : "Export now"}
            </button>
          </SettingsCard>

          <SettingsCard
            icon={<Layers className="h-4 w-4" aria-hidden="true" />}
            title="Data scope"
            description="Only datasets with a tested register exporter are available here."
          >
            <div className="grid gap-2 sm:grid-cols-2">
              <ScopeChip label="Sales transactions" checked available />
              <ScopeChip label="Customers" checked={canCustomers} available={canCustomers} />
              <ScopeChip label="Products & variants" checked={false} available={false} />
              <ScopeChip label="Inventory & stock" checked={false} available={false} />
              <ScopeChip label="Purchases" checked={false} available={false} />
              <ScopeChip label="Stock movements" checked={false} available={false} />
              <ScopeChip label="Suppliers" checked={false} available={false} />
              <ScopeChip label="Payments & receipts" checked={false} available={false} />
              <ScopeChip label="Returns & refunds" checked={false} available={false} />
              <ScopeChip label="Loyalty & points" checked={false} available={false} />
            </div>
          </SettingsCard>
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <SettingsCard
            icon={<CalendarClock className="h-4 w-4" aria-hidden="true" />}
            title="Scheduled exports"
            description="Scheduling is not supported on the register or export APIs."
          >
            <p className="rounded-xl bg-zinc-50 px-3 py-3 text-sm text-zinc-600">
              No scheduled export jobs exist for POS. Business Pro accounting CSV and e-invoice ZIP downloads are manual on the portal
              Exports page. Fake schedules are not shown.
            </p>
          </SettingsCard>

          <SettingsCard icon={<Clock3 className="h-4 w-4" aria-hidden="true" />} title="Recent exports" description="Downloads generated on this register in the current browser session.">
            <div className="min-w-0 overflow-x-auto">
              <DataTable
                aria-label="Recent exports"
                minWidth="32rem"
                columns={historyColumns}
                data={history}
                getRowId={(row) => row.id}
                emptyState={{ title: "No exports yet on this register session." }}
              />
            </div>
          </SettingsCard>

          <SettingsCard
            icon={<Cloud className="h-4 w-4" aria-hidden="true" />}
            title="Synchronization & ownership"
            description="Export files are local downloads. There is no shared export-policy document to sync."
          >
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-zinc-500">Ownership</dt>
                <dd className="font-semibold">Register download · Business Pro for GL / e-invoice</dd>
              </div>
              <div>
                <dt className="text-zinc-500">Status</dt>
                <dd>
                  <SettingsStatus tone={syncTone}>{offline ? "Offline" : "Ready"}</SettingsStatus>
                </dd>
              </div>
              <div>
                <dt className="text-zinc-500">Last settings sync</dt>
                <dd className="font-semibold tabular-nums">{settingsUpdatedAt?.trim() || "—"}</dd>
              </div>
              <div>
                <dt className="text-zinc-500">Secrets</dt>
                <dd className="font-semibold">Never included</dd>
              </div>
            </dl>
            <div className="mt-3">
              <SettingsSwitch label="Export policy sync" checked={false} disabled onChange={() => undefined} />
              <p className="mt-1 text-xs text-zinc-500">No Save/Discard bar — this screen runs exports; it does not edit a synced policy.</p>
            </div>
          </SettingsCard>
        </div>
      </div>

      {notice ? (
        <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {notice}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      ) : null}
      <p className="text-xs text-zinc-500">
        Scope for this sign-in: {scope}. Passwords, tokens, PIN hashes and raw database copies are never exported.
      </p>
    </div>
  );
}
