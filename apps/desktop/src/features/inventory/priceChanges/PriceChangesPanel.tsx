import type { PriceChange } from "@ai-pos/shared-types";
import { formatDateTime } from "@ai-pos/ui";
import { CalendarClock, CheckCircle2, Layers, RefreshCw, XCircle } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { DataTable, type DataTableColumn } from "../../../components/DataTable";
import { useConfirm } from "../../../components/ConfirmDialog";
import { activeStore } from "../../checkout/currency";
import { inventoryApi, inventoryError } from "../api";
import { useResource } from "../resource";
import { Banner } from "../ui";
import { PriceChangeActionsMenu } from "./PriceChangeActionsMenu";
import { PriceChangeDetailsDrawer } from "./PriceChangeDetailsDrawer";
import { priceChangeTableFilters } from "./PriceChangeFilterDrawer";
import { PriceChangeFormModal } from "./PriceChangeFormModal";
import { PriceChangeMetricCard, PriceChangeMetricGrid } from "./PriceChangeMetricCard";
import { PriceChangeStatusBadge } from "./PriceChangeStatusBadge";
import { PriceChangesPageHeader } from "./PriceChangesPageHeader";
import {
  EMPTY_PRICE_CHANGE_FILTERS,
  filterPriceChanges,
  priceChangeCreators,
  priceChangeMetrics,
  type PriceChangeFilters,
} from "./priceChangeMetrics";

type Access = {
  online: boolean;
  storeId: string | null;
  canPrice: boolean;
  catalogAdmin: boolean;
};

function when(value: string | null | undefined): string {
  if (!value) return "—";
  try {
    return formatDateTime(value);
  } catch {
    return value;
  }
}

export function PriceChangesPanel(access: Access) {
  const confirm = useConfirm();
  const canManage = access.canPrice && access.online;
  const load = useCallback(() => inventoryApi.priceChanges(), []);
  const { data, error, loading, reload } = useResource(load, access.online);
  const [filters, setFilters] = useState<PriceChangeFilters>(EMPTY_PRICE_CHANGE_FILTERS);
  const [q, setQ] = useState("");
  const [creating, setCreating] = useState(false);
  const [details, setDetails] = useState<PriceChange | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const allRows = Array.isArray(data) ? data : [];
  const metrics = useMemo(() => priceChangeMetrics(allRows), [allRows]);
  const creators = useMemo(() => priceChangeCreators(allRows), [allRows]);
  const rows = useMemo(() => filterPriceChanges(allRows, filters, q), [allRows, filters, q]);
  const tableFilters = useMemo(() => priceChangeTableFilters(filters, creators, setFilters), [creators, filters]);
  const branchLabel = activeStore().name || (access.storeId ? "This branch" : "All branches");

  const act = useCallback(
    async (change: PriceChange, action: "apply" | "cancel") => {
      if (!canManage || change.status !== "SCHEDULED") return;
      const ok = await confirm({
        title: action === "apply" ? "Apply price change" : "Cancel price change",
        message:
          action === "apply"
            ? `Apply ${change.name} now? New prices reach registers on their next sync. Past sales keep the price they used.`
            : `Cancel ${change.name}? It will not run.`,
        confirmLabel: action === "apply" ? "Apply" : "Cancel change",
        tone: action === "cancel" ? "danger" : "default",
      });
      if (!ok) return;
      setBusyId(change.id);
      setFormError(null);
      try {
        if (action === "apply") await inventoryApi.applyPriceChange(change.id);
        else await inventoryApi.cancelPriceChange(change.id);
        setMessage(action === "apply" ? `${change.name} applied.` : `${change.name} cancelled.`);
        reload();
      } catch (caught) {
        setFormError(inventoryError(caught, "Could not update the price change."));
      } finally {
        setBusyId(null);
      }
    },
    [canManage, confirm, reload],
  );

  const columns: DataTableColumn<PriceChange>[] = useMemo(
    () => [
      {
        id: "name",
        header: "Change name",
        cell: (row) => (
          <button type="button" className="min-w-0 text-start" onClick={() => setDetails(row)}>
            <span className="block truncate font-semibold text-zinc-950 dark:text-white">{row.name}</span>
            <span className="block truncate font-mono text-xs text-zinc-500">{row.id.slice(0, 8)}</span>
          </button>
        ),
        sortValue: (row) => row.name,
      },
      {
        id: "type",
        header: "Type",
        cell: () => (
          <span className="inline-flex rounded-full bg-orange-500/10 px-2.5 py-1 text-[0.6875rem] font-semibold text-orange-800 dark:text-orange-300">
            Scheduled batch
          </span>
        ),
      },
      {
        id: "scope",
        header: "Scope",
        cell: (row) => <span className="text-sm text-zinc-700 dark:text-zinc-200">Products ({row.lines.length})</span>,
        sortValue: (row) => row.lines.length,
      },
      {
        id: "items",
        header: "Items",
        align: "right",
        cell: (row) => <span className="tabular-nums font-semibold">{row.lines.length}</span>,
        sortValue: (row) => row.lines.length,
      },
      {
        id: "schedule",
        header: "Schedule / Applied",
        cell: (row) => (
          <span className="text-sm">{row.status === "APPLIED" && row.applied_at ? when(row.applied_at) : when(row.run_at)}</span>
        ),
        sortValue: (row) => row.applied_at ?? row.run_at,
      },
      {
        id: "status",
        header: "Status",
        cell: (row) => <PriceChangeStatusBadge status={row.status} />,
        sortValue: (row) => row.status,
      },
      {
        id: "by",
        header: "By",
        cell: (row) => row.created_by_name ?? "—",
        sortValue: (row) => row.created_by_name ?? "",
      },
      {
        id: "actions",
        header: "",
        align: "right",
        cell: (row) => (
          <PriceChangeActionsMenu
            change={row}
            canManage={canManage}
            busy={busyId === row.id}
            onView={() => setDetails(row)}
            onApply={() => void act(row, "apply")}
            onCancel={() => void act(row, "cancel")}
          />
        ),
      },
    ],
    [act, busyId, canManage],
  );

  return (
    <section className="flex min-h-0 min-w-0 flex-col gap-3" data-price-changes="panel">
      <PriceChangesPageHeader branchLabel={branchLabel} />

      <PriceChangeMetricGrid>
        <PriceChangeMetricCard icon={Layers} tone="emerald" label="Total changes" value={metrics.total} />
        <PriceChangeMetricCard icon={CalendarClock} tone="violet" label="Scheduled" value={metrics.scheduled} />
        <PriceChangeMetricCard icon={CheckCircle2} tone="emerald" label="Completed" value={metrics.applied} />
        <PriceChangeMetricCard icon={XCircle} tone="red" label="Cancelled" value={metrics.cancelled} />
      </PriceChangeMetricGrid>

      <Banner tone="info">A price change is a scheduled record. Completed sales keep the price they used.</Banner>
      <Banner tone="info">Shelf labels PDF is available in Business Pro. Print labels there after a change applies.</Banner>
      {!access.online ? <Banner tone="info">Connect to schedule or apply price changes.</Banner> : null}
      {error ? <Banner tone="error">{error}</Banner> : null}
      {formError ? <Banner tone="error">{formError}</Banner> : null}
      {message ? <Banner tone="ok">{message}</Banner> : null}

      <DataTable
        aria-label="Price changes"
        variant="flush"
        density="compact"
        stickyHeader
        className="min-h-0 min-w-0 flex-1 overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
        minWidth="56rem"
        data={rows}
        columns={columns}
        getRowId={(row) => row.id}
        isLoading={loading}
        emptyState={{
          title: "No price changes match",
          description: "Try clearing filters or schedule a new change.",
        }}
        pagination={{ mode: "client", pageSize: 10, pageSizeOptions: [10, 25, 50] }}
        toolbar={{
          search: {
            value: q,
            onChange: setQ,
            placeholder: "Search by change name, reference or product…",
            label: "Search price changes",
          },
          filters: tableFilters,
          actions: (
            <div className="flex flex-wrap items-center gap-2" data-price-changes="toolbar-actions">
              <button
                type="button"
                disabled={!access.online || loading}
                onClick={() => reload()}
                aria-label="Refresh"
                title="Refresh"
                className="box-border inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-800 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              >
                <RefreshCw size={16} aria-hidden="true" />
              </button>
              {canManage ? (
                <button
                  type="button"
                  onClick={() => setCreating(true)}
                  className="box-border inline-flex h-11 items-center gap-1.5 rounded-xl bg-primary px-3 text-sm font-semibold text-white shadow-sm shadow-primary/25"
                  data-price-change-new="toolbar"
                >
                  + New price change
                </button>
              ) : null}
            </div>
          ),
        }}
      />

      {creating ? (
        <PriceChangeFormModal
          storeId={access.storeId}
          online={access.online}
          onClose={() => setCreating(false)}
          onCreated={(name) => {
            setCreating(false);
            setMessage(`${name} scheduled.`);
            reload();
          }}
        />
      ) : null}
      {details ? <PriceChangeDetailsDrawer change={details} onClose={() => setDetails(null)} /> : null}
    </section>
  );
}
