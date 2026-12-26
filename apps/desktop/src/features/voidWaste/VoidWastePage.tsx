import { Permission } from "@ai-pos/shared-types";
import { useCallback, useEffect, useMemo, useState } from "react";
import { PageFrame } from "../../components/shell/RegisterShell";
import type { CashierSession } from "../auth/session";
import { useBusinessCurrency } from "../checkout/currency";
import { useRegisterConnection } from "../sync/registerConnection";
import { monthStartIso, todayIso } from "../restaurant/billHistory";
import type { MovementRow } from "../inventory/api";
import { RecordWasteModal } from "./RecordWasteModal";
import { voidWasteRowActions } from "./VoidWasteActionsMenu";
import { VoidWasteDataTable, voidWasteColumns } from "./VoidWasteDataTable";
import { VoidWasteDetailsPanel } from "./VoidWasteDetailsPanel";
import { exportVoidWasteCsv } from "./VoidWasteExport";
import { EMPTY_VOID_WASTE_FILTERS, voidWasteTableFilters, type VoidWasteFilters } from "./VoidWasteFilterDrawer";
import { VoidWasteMetricCards } from "./VoidWasteMetricCards";
import { buildVoidWasteKpis, type VoidWasteTab } from "./voidWasteMetrics";
import { VoidWastePageHeader } from "./VoidWastePageHeader";
import {
  filterRecords,
  mergeRecords,
  recordsFromVoids,
  recordsFromWaste,
  type VoidWasteRecord,
} from "./voidWasteRecords";
import { VoidWasteTabs } from "./VoidWasteTabs";
import { VoidWasteToolbar } from "./VoidWasteToolbar";
import {
  loadCancellations,
  loadWasteMovements,
  recordIngredientWaste,
  voidWasteError,
  type CancellationReport,
} from "./voidWasteApi";

/** Touch-first Void & Waste workspace over cancellation reports and stock waste adjustments. */
export function VoidWastePage({ session }: { session: CashierSession }) {
  const currency = useBusinessCurrency();
  const storeId = session.user.store_id;
  const canReadReports = session.user.permissions.includes(Permission.PortalReportsRead);
  const canAdjust = session.user.permissions.includes(Permission.InventoryAdjustStock);
  const connection = useRegisterConnection();
  const online = !connection.offline;

  const [tab, setTab] = useState<VoidWasteTab>("all");
  const [filters, setFilters] = useState<VoidWasteFilters>(() => ({
    ...EMPTY_VOID_WASTE_FILTERS,
    from: monthStartIso(),
    to: todayIso(),
  }));
  const [report, setReport] = useState<CancellationReport | null>(null);
  const [movements, setMovements] = useState<MovementRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);

  const patch = (next: Partial<VoidWasteFilters>) => setFilters((current) => ({ ...current, ...next }));

  const refresh = useCallback(async () => {
    setBusy(true);
    setError(null);
    const errors: string[] = [];
    if (canReadReports) {
      try {
        setReport(await loadCancellations({ from: filters.from, to: filters.to, storeId }));
      } catch (caught) {
        setReport(null);
        errors.push(voidWasteError(caught, "Could not load voids."));
      }
    } else {
      setReport(null);
    }
    try {
      setMovements(await loadWasteMovements(storeId));
    } catch (caught) {
      setMovements([]);
      errors.push(voidWasteError(caught, "Could not load waste history."));
    }
    setError(errors[0] ?? null);
    setBusy(false);
  }, [canReadReports, filters.from, filters.to, storeId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const allRecords = useMemo(
    () => mergeRecords(recordsFromVoids(report), recordsFromWaste(movements)),
    [movements, report],
  );
  const visible = useMemo(
    () => filterRecords(allRecords, { tab, query: filters.query, reason: filters.reason }),
    [allRecords, filters.query, filters.reason, tab],
  );
  const selected = visible.find((row) => row.id === selectedId) ?? visible[0] ?? null;

  useEffect(() => {
    if (selected && selected.id !== selectedId) setSelectedId(selected.id);
  }, [selected, selectedId]);

  const kpis = useMemo(() => buildVoidWasteKpis(report, movements, currency), [currency, movements, report]);
  const counts = useMemo(() => {
    const voids = allRecords.filter((row) => row.kind === "void").length;
    const waste = allRecords.filter((row) => row.kind === "waste").length;
    return { all: voids + waste, voids, waste };
  }, [allRecords]);

  const columns = useMemo(() => voidWasteColumns(currency), [currency]);

  const printSummary = (record: VoidWasteRecord) => {
    setNotice(`Print uses the saved ${record.kind} snapshot for ${record.reference}. No ledger change.`);
  };

  return (
    <PageFrame
      title="Void & Waste"
      sync={
        online
          ? { tone: "live", label: "Live", title: "Voids and waste use the server ledger." }
          : { tone: "offline", label: "Offline", title: "Void & waste stays closed until the connection returns." }
      }
      drawer={null}
    >
      <div className="flex min-h-full min-w-0 flex-col gap-3 p-3 sm:p-4 xl:h-full xl:min-h-0 xl:overflow-hidden" data-void-waste="page">
        <VoidWastePageHeader
          canExport={visible.length > 0}
          canRecordWaste={Boolean(canAdjust && storeId)}
          onExport={() => exportVoidWasteCsv(visible, currency)}
          onRecordWaste={() => setRecording(true)}
        />
        <VoidWasteMetricCards kpis={kpis} />
        {!canReadReports ? (
          <p className="text-sm text-amber-800 dark:text-amber-200">
            Reports permission is required to list voids. Waste history still loads when stock movements are available.
          </p>
        ) : null}
        {notice ? <p className="text-sm text-zinc-600 dark:text-zinc-300">{notice}</p> : null}
        <VoidWasteTabs tab={tab} counts={counts} onChange={setTab} />
        <div className="grid min-h-0 min-w-0 flex-1 grid-cols-1 gap-3 xl:grid-cols-[minmax(0,1.55fr)_minmax(19rem,22rem)]">
          <section className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-zinc-800 dark:bg-zinc-900">
            <VoidWasteDataTable
              records={visible}
              columns={columns}
              loading={busy}
              error={error}
              filters={filters}
              selectedId={selected?.id ?? null}
              onSelect={(row) => setSelectedId(row.id)}
              onRetry={() => void refresh()}
              onSearch={(query) => patch({ query })}
              filtersConfig={voidWasteTableFilters(filters, patch)}
              toolbarActions={
                <VoidWasteToolbar
                  from={filters.from}
                  to={filters.to}
                  refreshing={busy}
                  onRefresh={() => void refresh()}
                />
              }
              rowActions={(row) =>
                voidWasteRowActions(row, {
                  onView: (record) => setSelectedId(record.id),
                  onPrint: printSummary,
                })
              }
              emptyState={{
                title: "No records in this view",
                description: "Voided orders and posted waste for this branch appear here.",
                action:
                  canAdjust && storeId ? (
                    <button
                      type="button"
                      className="inline-flex h-11 items-center rounded-full bg-primary px-3 text-sm font-semibold text-white"
                      onClick={() => setRecording(true)}
                    >
                      Record Waste
                    </button>
                  ) : undefined,
              }}
            />
          </section>
          <VoidWasteDetailsPanel record={selected} currency={currency} onPrint={printSummary} />
        </div>
      </div>

      {recording && storeId ? (
        <RecordWasteModal
          storeId={storeId}
          online={online}
          busy={busy}
          onClose={() => setRecording(false)}
          onSubmit={async (input) => {
            setBusy(true);
            setError(null);
            try {
              await recordIngredientWaste({
                productId: input.productId,
                storeId,
                quantity: input.quantity,
                reason: input.reason,
                note: input.note,
              });
              setNotice(`Waste recorded for ${input.productLabel || "item"}.`);
              setRecording(false);
              await refresh();
            } catch (caught) {
              setError(voidWasteError(caught, "Could not record waste."));
            } finally {
              setBusy(false);
            }
          }}
        />
      ) : null}

    </PageFrame>
  );
}
