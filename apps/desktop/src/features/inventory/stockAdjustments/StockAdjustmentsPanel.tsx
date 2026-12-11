import { useCallback, useMemo, useState } from "react";
import { useCapabilities } from "../../../lib/capabilities";
import { requestCatalogueSync } from "../../checkout/catalog";
import { inventoryApi, type MovementRow } from "../api";
import type { WorkspaceAccess } from "../panels";
import { useResource } from "../resource";
import { Banner } from "../ui";
import { AdjustmentApprovalPanel } from "./AdjustmentApprovalPanel";
import { AdjustmentDetailsDrawer } from "./AdjustmentDetailsDrawer";
import { adjustmentTableFilters } from "./StockAdjustmentFilterDrawer";
import { StockAdjustmentModal } from "./StockAdjustmentModal";
import { StockAdjustmentsDataTable } from "./StockAdjustmentsDataTable";
import { StockAdjustmentsPageHeader } from "./StockAdjustmentsPageHeader";
import { StockAdjustmentsToolbar } from "./StockAdjustmentsToolbar";
import {
  EMPTY_ADJUSTMENT_FILTERS,
  adjustmentPageCopy,
  adjustmentsApplicable,
  adjustmentsForActiveProfile,
  filterAdjustments,
  sortAdjustmentsNewestFirst,
  type AdjustmentFilters,
} from "./adjustmentMetrics";

export function StockAdjustmentsPanel(access: WorkspaceAccess) {
  const { available } = useCapabilities();
  const load = useCallback(
    () =>
      inventoryApi.movements({
        store_id: access.storeId,
        limit: 200,
      }),
    [access.storeId],
  );
  const { data, error, loading, reload } = useResource(load, access.online);
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<AdjustmentFilters>(EMPTY_ADJUSTMENT_FILTERS);
  const [creating, setCreating] = useState(false);
  const [viewing, setViewing] = useState<MovementRow | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const canWrite = access.canAdjust;
  const applicable = adjustmentsApplicable(access.profile);
  const copy = adjustmentPageCopy(access.profile, access.fnb);
  const scoped = useMemo(
    () => sortAdjustmentsNewestFirst(adjustmentsForActiveProfile(data ?? [], access.profile, available)),
    [access.profile, available, data],
  );
  const visible = useMemo(() => filterAdjustments(scoped, query, filters), [filters, query, scoped]);
  const tableFilters = useMemo(() => adjustmentTableFilters(filters, setFilters), [filters]);

  function notice(text: string) {
    setMessage(text);
    setActionError(null);
    requestCatalogueSync();
    reload();
  }

  if (!available) {
    return (
      <section className="space-y-[var(--pos-space-4)]">
        <Banner tone="error">
          Business profile is not available on this register. Stock adjustments stay hidden until the tenant profile is
          verified.
        </Banner>
      </section>
    );
  }

  if (!applicable) {
    return (
      <section className="space-y-[var(--pos-space-4)]">
        <Banner tone="info">
          Generic stock adjustments are not used for this business type. Pharmacy uses lot receive, waste, and release
          workflows instead.
        </Banner>
      </section>
    );
  }

  return (
    <section className="space-y-[var(--pos-space-4)]">
      <StockAdjustmentsPageHeader
        title={copy.title}
        subtitle={copy.subtitle}
        canAdd={canWrite}
        online={access.online}
        onAdd={() => setCreating(true)}
      />

      <AdjustmentApprovalPanel />
      {access.online ? null : (
        <Banner tone="info">Stock adjustments need a live connection. Unsupported offline writes are never queued as accepted.</Banner>
      )}
      {canWrite ? null : (
        <Banner tone="info">You can view posted adjustments. Creating them requires inventory adjust permission.</Banner>
      )}
      {error ? <Banner tone="error">{error}</Banner> : null}
      {actionError ? <Banner tone="error">{actionError}</Banner> : null}
      {message ? <Banner tone="ok">{message}</Banner> : null}
      {loading ? <p className="text-sm text-zinc-500">Loading…</p> : null}

      <StockAdjustmentsDataTable
        rows={visible}
        searchPlaceholder={copy.searchPlaceholder}
        query={query}
        onQuery={setQuery}
        filters={tableFilters}
        onView={setViewing}
        toolbarActions={<StockAdjustmentsToolbar rows={visible} onRefresh={reload} />}
      />

      {creating ? (
        <StockAdjustmentModal
          row={null}
          pharmacy={access.pharmacy}
          online={access.online}
          storeId={access.storeId}
          ingredientLabel={copy.itemLabel}
          onClose={() => setCreating(false)}
          onSaved={() => {
            setCreating(false);
            notice("Stock adjustment posted.");
          }}
          onError={(text) => setActionError(text)}
        />
      ) : null}

      {viewing ? <AdjustmentDetailsDrawer row={viewing} onClose={() => setViewing(null)} /> : null}
    </section>
  );
}
