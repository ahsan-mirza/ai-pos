import {
  AUDIT_ACTION_LABELS,
  Permission,
  type AuditActionType,
  type AuditLogRow,
  type AuditSummary,
} from "@ai-pos/shared-types";
import { AxizTabs, formatDateTime } from "@ai-pos/ui";
import {
  AlertTriangle,
  CalendarDays,
  Database,
  FileDown,
  FileSpreadsheet,
  RefreshCw,
  Settings2,
  ShieldAlert,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  DataTable,
  usePagination,
  type DataTableColumn,
  type TableFilter,
} from "../../../components/DataTable";
import { auditStatus, inTauri, type AuditQueueStatus } from "../../../lib/tauri";
import { RetailRequestError } from "../../../lib/retailClient";
import { settingsAuditSummary } from "../settingsAudit";
import {
  SettingsCard,
  SettingsOwnershipBadge,
  SettingsReadOnlyNotice,
  SettingsStatus,
} from "../settingsUi";
import { AuditDetailsPanel } from "./AuditDetailsPanel";
import {
  AUDIT_CATEGORY_TABS,
  actionLabel,
  auditSeverity,
  metricCardsFromSummary,
  moduleLabel,
  rowDetails,
  severityLabel,
  type AuditCategoryId,
  type AuditMetricCard,
  type AuditMetricId,
  type AuditSeverity,
} from "./auditCategories";
import {
  PAGE_SIZE,
  downloadAuditExport,
  initialFilters,
  summarySince,
  toQuery,
  useAuditEntry,
  useAuditTrailData,
  type AuditFilterState,
  type RangePreset,
} from "./auditApi";

const RANGE_OPTIONS: { value: RangePreset; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "7d", label: "Last 7 Days" },
  { value: "30d", label: "Last 30 Days" },
  { value: "90d", label: "Last 90 Days" },
  { value: "custom", label: "Custom range" },
];

const METRIC_ICONS: Record<AuditMetricId, LucideIcon> = {
  total: CalendarDays,
  user: Users,
  config: Settings2,
  data: Database,
  security: ShieldAlert,
};

const METRIC_ICON_TONE: Record<AuditMetricCard["tone"], string> = {
  orange: "bg-primary/10 text-primary",
  green: "bg-emerald-50 text-emerald-700",
  yellow: "bg-amber-50 text-amber-700",
  amber: "bg-orange-50 text-orange-700",
  red: "bg-red-50 text-red-700",
};

function initials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]!.toUpperCase())
      .join("") || "?"
  );
}

function severityTone(severity: AuditSeverity): "danger" | "warn" | "busy" {
  if (severity === "high") return "danger";
  if (severity === "medium") return "warn";
  return "busy";
}

function useNarrow(breakpoint = 1100): boolean {
  const [narrow, setNarrow] = useState(() =>
    typeof window === "undefined" ? false : window.matchMedia(`(max-width: ${breakpoint}px)`).matches,
  );
  useEffect(() => {
    const media = window.matchMedia(`(max-width: ${breakpoint}px)`);
    const onChange = () => setNarrow(media.matches);
    onChange();
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [breakpoint]);
  return narrow;
}

function MetricGrid({ cards }: { cards: AuditMetricCard[] }) {
  if (cards.length === 0) return null;
  return (
    <div className="flex min-w-0 flex-row flex-wrap gap-2.5" data-audit-metrics="row">
      {cards.map((card) => {
        const Icon = METRIC_ICONS[card.id];
        return (
          <article
            key={card.id}
            className="inline-flex w-max max-w-full shrink-0 items-center gap-2.5 rounded-xl border border-zinc-200 bg-white px-3 py-2.5 shadow-sm"
          >
            <span
              className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${METRIC_ICON_TONE[card.tone]}`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 pr-0.5">
              <p className="whitespace-nowrap text-[0.6875rem] font-medium uppercase tracking-wide text-zinc-500">
                {card.label}
              </p>
              <p className="mt-0.5 text-xl font-semibold tabular-nums leading-6 text-zinc-900">
                {card.value.toLocaleString()}
              </p>
            </div>
          </article>
        );
      })}
    </div>
  );
}

function ActiveStaffCard({ summary }: { summary: AuditSummary }) {
  if (summary.active_staff.length === 0) return null;
  return (
    <SettingsCard
      title="User activity"
      description={`Signed in within the last ${summary.session_window_minutes} minutes (${summary.active_staff_sessions} sessions).`}
    >
      <ul className="flex flex-col gap-3">
        {summary.active_staff.map((staff) => (
          <li key={staff.user_id} className="flex min-w-0 items-center gap-3">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary/10 text-[0.625rem] font-bold text-primary">
              {initials(staff.user_name)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-zinc-900">{staff.user_name}</p>
              <p className="truncate text-[0.6875rem] text-zinc-500">
                {[staff.user_role, staff.store_code, staff.client_device].filter(Boolean).join(" · ")}
              </p>
            </div>
            <time className="shrink-0 text-[0.6875rem] tabular-nums text-zinc-500">
              {formatDateTime(staff.last_login_at) || "—"}
            </time>
          </li>
        ))}
      </ul>
    </SettingsCard>
  );
}

export function AuditTrailPanel({
  permissions,
  offline = false,
  timezone,
  registerCode,
  settingsUpdatedAt,
  settingsUpdatedBy,
}: {
  permissions: readonly string[];
  offline?: boolean;
  timezone?: string | null;
  registerCode?: string | null;
  settingsUpdatedAt?: string | null;
  settingsUpdatedBy?: string | null;
}) {
  const canRead = permissions.includes(Permission.AuditRead);
  const narrow = useNarrow();
  const [filters, setFilters] = useState<AuditFilterState>(initialFilters);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [exporting, setExporting] = useState<"csv" | "pdf" | null>(null);
  const [exportNote, setExportNote] = useState<string | null>(null);
  const [queue, setQueue] = useState<AuditQueueStatus | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setFilters((current) => (current.search === search ? current : { ...current, search }));
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const query = useMemo(() => toQuery(filters), [filters]);
  const since = useMemo(() => summarySince(filters), [filters]);
  const pager = usePagination({ initialPageSize: PAGE_SIZE, resetKeys: [query] });
  const { page, summary, facets, reload, lastLoadedAt } = useAuditTrailData(
    query,
    since,
    pager.offset,
    pager.pageSize,
    canRead,
    offline,
  );
  const selectedRow = page.data?.rows.find((row) => row.id === selectedId) ?? null;
  const detail = useAuditEntry(selectedRow?.id ?? null, offline);

  useEffect(() => {
    if (!inTauri()) return;
    let live = true;
    const load = () => {
      void auditStatus()
        .then((status) => {
          if (live) setQueue(status);
        })
        .catch(() => {
          if (live) setQueue(null);
        });
    };
    load();
    const timer = window.setInterval(load, 15_000);
    return () => {
      live = false;
      window.clearInterval(timer);
    };
  }, []);

  if (!canRead) {
    return (
      <SettingsReadOnlyNotice
        title="Audit trail"
        detail="Your role does not include audit:read. Ask an administrator for access to view Business Pro audit events."
      />
    );
  }

  const metrics = metricCardsFromSummary(summary.data);
  const cached = page.cached || summary.cached;
  const syncTone = offline || page.state === "error" ? "warn" : cached ? "warn" : "ok";
  const syncLabel = offline
    ? "Offline · cached trail"
    : page.state === "error" && !page.data
      ? "API unavailable"
      : cached
        ? "Cached · last loaded"
        : "Synced with Business Pro";

  const userOptions = (facets.data?.users ?? []).map((user) => ({
    value: user.id,
    label: user.role ? `${user.name} (${user.role})` : user.name,
  }));
  const moduleOptions = (facets.data?.entities ?? []).map((entity) => ({
    value: entity,
    label: moduleLabel(entity),
  }));
  const actionOptions = (Object.keys(AUDIT_ACTION_LABELS) as AuditActionType[]).map((type) => ({
    value: type,
    label: AUDIT_ACTION_LABELS[type],
  }));

  const tableFilters: TableFilter[] = [
    {
      id: "range",
      label: "Date range",
      value: filters.range,
      clearedValue: "7d",
      kind: "select",
      options: RANGE_OPTIONS.map((item) => ({ value: item.value, label: item.label })),
      onChange: (value) => setFilters((current) => ({ ...current, range: value as RangePreset })),
    },
    {
      id: "customFrom",
      label: "From",
      value: filters.customFrom,
      kind: "date",
      hidden: (values) => (values.range ?? filters.range) !== "custom",
      onChange: (value) => setFilters((current) => ({ ...current, customFrom: value })),
    },
    {
      id: "customTo",
      label: "To",
      value: filters.customTo,
      kind: "date",
      hidden: (values) => (values.range ?? filters.range) !== "custom",
      onChange: (value) => setFilters((current) => ({ ...current, customTo: value })),
    },
    {
      id: "userId",
      label: "User",
      value: filters.userId,
      kind: "select",
      options: [{ value: "", label: "All Users" }, ...userOptions],
      onChange: (value) => setFilters((current) => ({ ...current, userId: value })),
    },
    {
      id: "module",
      label: "Module",
      value: filters.module,
      kind: "select",
      options: [{ value: "", label: "All Modules" }, ...moduleOptions],
      onChange: (value) => setFilters((current) => ({ ...current, module: value })),
    },
    {
      id: "actionType",
      label: "Action",
      value: filters.actionType,
      kind: "select",
      options: [{ value: "", label: "All Actions" }, ...actionOptions],
      onChange: (value) =>
        setFilters((current) => ({ ...current, actionType: value as AuditActionType | "" })),
    },
    {
      id: "severity",
      label: "Severity",
      value: filters.severity,
      kind: "select",
      options: [
        { value: "", label: "All Severities" },
        { value: "high", label: "High" },
        { value: "medium", label: "Medium" },
        { value: "info", label: "Info" },
      ],
      onChange: (value) =>
        setFilters((current) => ({ ...current, severity: value as AuditSeverity | "" })),
    },
  ];

  const columns: DataTableColumn<AuditLogRow>[] = [
    {
      id: "when",
      header: "Date & time",
      cell: (row) => (
        <span className="tabular-nums text-xs text-zinc-700">
          {formatDateTime(row.occurred_at, timezone ?? undefined) || row.occurred_at}
        </span>
      ),
    },
    {
      id: "user",
      header: "User",
      cell: (row) => (
        <span className="inline-flex min-w-0 items-center gap-2">
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-primary/10 text-[0.625rem] font-bold text-primary">
            {row.user_name ? initials(row.user_name) : "SY"}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-medium text-zinc-900">
              {row.user_name ?? "System"}
            </span>
            {row.user_role ? (
              <span className="block truncate text-[0.6875rem] text-zinc-500">{row.user_role}</span>
            ) : null}
          </span>
        </span>
      ),
    },
    {
      id: "module",
      header: "Module",
      cell: (row) => <span className="text-xs text-zinc-700">{moduleLabel(row.target_entity)}</span>,
    },
    {
      id: "action",
      header: "Action",
      cell: (row) => (
        <span className="text-xs font-semibold text-zinc-800">
          {actionLabel(row.action_type, row.action)}
        </span>
      ),
    },
    {
      id: "details",
      header: "Details / reference",
      cell: (row) => <span className="line-clamp-2 text-xs text-zinc-600">{rowDetails(row)}</span>,
    },
    {
      id: "severity",
      header: "Severity",
      cell: (row) => {
        const severity = auditSeverity(row);
        return <SettingsStatus tone={severityTone(severity)}>{severityLabel(severity)}</SettingsStatus>;
      },
    },
  ];

  const clearFilters = () => {
    setFilters(initialFilters);
    setSearch("");
    setSelectedId(null);
  };

  const runExport = async (format: "csv" | "pdf") => {
    if (offline) {
      setExportNote("Export needs a live connection to Business Pro.");
      return;
    }
    setExporting(format);
    setExportNote(null);
    try {
      const filename = await downloadAuditExport(query, format);
      setExportNote(
        `Downloaded ${filename}. Scope matches the current filters (max 5,000 events). Export is logged centrally.`,
      );
      reload();
    } catch (error) {
      const message =
        error instanceof RetailRequestError
          ? error.message
          : "Audit export failed.";
      setExportNote(message);
    } finally {
      setExporting(null);
    }
  };

  const total = page.data?.total ?? 0;
  const rows = page.data?.rows ?? [];

  return (
    <div className="flex min-w-0 flex-col gap-4" data-settings-audit-trail>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SettingsOwnershipBadge>
          Business Pro is the canonical audit history. This register shows authorized events and never edits them.
        </SettingsOwnershipBadge>
        <div className="flex flex-wrap items-center gap-2">
          <SettingsStatus tone={syncTone}>{syncLabel}</SettingsStatus>
          <button
            type="button"
            aria-label="Refresh"
            title="Refresh"
            onClick={() => reload()}
            disabled={offline || page.state === "loading"}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${page.state === "loading" ? "animate-spin" : ""}`} aria-hidden="true" />
          </button>
        </div>
      </div>

      {page.state === "error" && page.message ? (
        <p role="alert" className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {page.message}
            {page.cached ? " Showing previously loaded records." : ""}
          </span>
        </p>
      ) : null}
      {cached && page.state === "ready" ? (
        <p className="text-sm text-amber-800">Showing cached audit data from the last successful load.</p>
      ) : null}
      {exportNote ? <p className="text-sm text-zinc-700">{exportNote}</p> : null}

      <MetricGrid cards={metrics} />

      <AxizTabs
        ariaLabel="Audit event categories"
        activeTab={filters.category}
        onChange={(id) => {
          const category = id as AuditCategoryId;
          setFilters((current) => ({ ...current, category }));
          setSelectedId(null);
        }}
        tabs={AUDIT_CATEGORY_TABS.map((tab) => ({ id: tab.id, label: tab.label }))}
      />

      <div className={`grid min-w-0 gap-4 ${selectedRow && !narrow ? "xl:grid-cols-[minmax(0,1fr)_minmax(18rem,24rem)]" : ""}`}>
        <SettingsCard
          title={`Audit Log (${total.toLocaleString()} events)`}
          description="Authorized Business Pro events for this tenant and branch access."
          action={
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={Boolean(exporting) || offline}
                onClick={() => void runExport("csv")}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
                {exporting === "csv" ? "Exporting…" : "Export CSV"}
              </button>
              <button
                type="button"
                disabled={Boolean(exporting) || offline}
                onClick={() => void runExport("pdf")}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
              >
                <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
                {exporting === "pdf" ? "Exporting…" : "Export PDF"}
              </button>
            </div>
          }
        >
          <DataTable
            aria-label="Audit log"
            columns={columns}
            data={rows}
            getRowId={(row) => row.id}
            isLoading={page.state === "loading" && !page.data}
            isFetching={page.state === "loading" && Boolean(page.data)}
            error={page.state === "error" && !page.data ? page.message : null}
            onRetry={() => reload()}
            onRowClick={(row) => setSelectedId((current) => (current === row.id ? null : row.id))}
            emptyState={{
              title: "No audit events",
              description: "No activity matches these filters in Business Pro.",
            }}
            pagination={{
              mode: "server",
              currentPage: pager.page,
              pageSize: pager.pageSize,
              totalRecords: total,
              onPageChange: pager.setPage,
              onPageSizeChange: pager.setPageSize,
            }}
            toolbar={{
              search: {
                value: search,
                onChange: setSearch,
                placeholder: "Search by user, action, reference…",
                label: "Search audit log",
              },
              filters: tableFilters,
              onFiltersCommit: () => setSelectedId(null),
              onClearAll: clearFilters,
              actions: (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex h-9 items-center rounded-xl px-3 text-xs font-semibold text-zinc-600 hover:bg-zinc-100"
                >
                  Reset
                </button>
              ),
            }}
          />
        </SettingsCard>

        {selectedRow && !narrow ? (
          <div className="flex min-w-0 flex-col gap-4">
            <AuditDetailsPanel
              row={selectedRow}
              detail={detail}
              timezone={timezone}
              registerCode={registerCode}
              onClose={() => setSelectedId(null)}
              narrow={false}
            />
            {summary.data ? <ActiveStaffCard summary={summary.data} /> : null}
          </div>
        ) : null}
      </div>

      {selectedRow && narrow ? (
        <AuditDetailsPanel
          row={selectedRow}
          detail={detail}
          timezone={timezone}
          registerCode={registerCode}
          onClose={() => setSelectedId(null)}
          narrow
        />
      ) : null}

      {!selectedRow && summary.data ? (
        <div className="xl:max-w-[24rem]">
          <ActiveStaffCard summary={summary.data} />
        </div>
      ) : null}

      <SettingsCard title="Sync & ownership" description="Append-only central history. POS does not edit audit entries.">
        <dl className="grid min-w-0 gap-3 text-sm sm:grid-cols-2 xl:grid-cols-4">
          <div>
            <dt className="text-zinc-500">Last loaded</dt>
            <dd className="font-semibold tabular-nums">
              {lastLoadedAt ? formatDateTime(lastLoadedAt, timezone ?? undefined) || "—" : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-zinc-500">Status</dt>
            <dd className="font-semibold">
              <SettingsStatus tone={syncTone}>{syncLabel}</SettingsStatus>
            </dd>
          </div>
          <div>
            <dt className="text-zinc-500">Local queue</dt>
            <dd className="font-semibold">
              {queue
                ? `${queue.pending} pending · ${queue.rejected} rejected`
                : inTauri()
                  ? "—"
                  : "Browser preview"}
            </dd>
          </div>
          <div>
            <dt className="text-zinc-500">Ownership</dt>
            <dd className="font-semibold">Business Pro Authoritative</dd>
          </div>
        </dl>
        <p className="mt-3 text-xs text-zinc-500">
          {settingsAuditSummary(settingsUpdatedAt, settingsUpdatedBy, timezone)} Events are append-only
          and flow into the central Business Pro audit history.
        </p>
      </SettingsCard>
    </div>
  );
}
