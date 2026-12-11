import type {
  ReplenishmentRun,
  ReplenishmentSuggestion,
  SeasonalEvent,
  SupplierLeadTime,
} from "@ai-pos/shared-types";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useCapabilities } from "../../../lib/capabilities";
import { activeStore, useBusinessCurrency } from "../../checkout/currency";
import { requestCatalogueSync } from "../../checkout/catalog";
import { inventoryApi, inventoryError, type StoreRow } from "../api";
import { branchForReplenishment } from "../branchScope";
import type { WorkspaceAccess } from "../panels";
import { useResource } from "../resource";
import { INVENTORY_TAB_HANDOFF } from "../tabs";
import { Banner, Field, PrimaryButton, control } from "../ui";
import { CreateReplenishmentModal } from "./CreateReplenishmentModal";
import { ReplenishmentDetailsDrawer } from "./ReplenishmentDetailsDrawer";
import { replenishmentTableFilters } from "./ReplenishmentFilterDrawer";
import { ReplenishmentDataTable } from "./ReplenishmentDataTable";
import { ReplenishmentPageHeader } from "./ReplenishmentPageHeader";
import { ReplenishmentSettingsModal } from "./ReplenishmentSettingsModal";
import { ReplenishmentToolbar } from "./ReplenishmentToolbar";
import {
  EMPTY_REPLENISHMENT_FILTERS,
  filterSuggestions,
  replenishmentApplicable,
  replenishmentForActiveProfile,
  replenishmentPageCopy,
  selectedPurchaseValueCents,
  type ReplenishmentFilters,
} from "./replenishmentMetrics";

export function ReplenishmentPanel(access: WorkspaceAccess) {
  const { available } = useCapabilities();
  const currency = useBusinessCurrency();
  const registerId = activeStore().id;
  const [picked, setPicked] = useState(() => branchForReplenishment(access.storeId, registerId));
  const [stores, setStores] = useState<StoreRow[]>([]);
  const storeId = branchForReplenishment(access.storeId, picked);

  const loadRun = useCallback(
    () => (storeId ? inventoryApi.replenishment(storeId) : Promise.resolve(null)),
    [storeId],
  );
  const { data: run, error, loading, reload } = useResource(loadRun, access.online && Boolean(storeId));

  const [events, setEvents] = useState<SeasonalEvent[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierLeadTime[]>([]);
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<ReplenishmentFilters>(EMPTY_REPLENISHMENT_FILTERS);
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [createMode, setCreateMode] = useState<"recalculate" | "accept" | null>(null);
  const [viewing, setViewing] = useState<ReplenishmentSuggestion | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const canWrite = Boolean(access.manage);
  const applicable = replenishmentApplicable(access.profile);
  const copy = replenishmentPageCopy(access.profile, access.fnb);

  useEffect(() => {
    if (access.storeId || !access.online) return;
    void inventoryApi.stores().then(setStores).catch(() => setStores([]));
  }, [access.storeId, access.online]);

  useEffect(() => {
    if (access.storeId || stores.length === 0) return;
    if (!stores.some((store) => store.id === picked)) setPicked(stores[0]!.id);
  }, [access.storeId, stores, picked]);

  useEffect(() => {
    if (!access.online) return;
    void Promise.all([inventoryApi.replenishmentEvents(), inventoryApi.replenishmentSuppliers()])
      .then(([nextEvents, nextSuppliers]) => {
        setEvents(nextEvents);
        setSuppliers(nextSuppliers);
      })
      .catch(() => {
        setEvents([]);
        setSuppliers([]);
      });
  }, [access.online]);

  const adopt = useCallback((next: ReplenishmentRun | null) => {
    const pending = (next?.suggestions ?? []).filter((row) => row.status === "PENDING");
    setQuantities(Object.fromEntries(pending.map((row) => [row.id, String(row.suggested_qty)])));
    setSelected(new Set(pending.map((row) => row.id)));
  }, []);

  useEffect(() => {
    adopt(run ?? null);
  }, [adopt, run]);

  const scoped = useMemo(
    () => replenishmentForActiveProfile(run?.suggestions ?? [], access.profile, available),
    [access.profile, available, run],
  );
  const visible = useMemo(() => filterSuggestions(scoped, query, filters), [filters, query, scoped]);
  const tableFilters = useMemo(() => replenishmentTableFilters(filters, setFilters), [filters]);
  const branchName = stores.find((store) => store.id === storeId)?.name ?? activeStore().name;
  const purchaseValue = selectedPurchaseValueCents(scoped, selected, quantities);

  function notice(text: string) {
    setMessage(text);
    setActionError(null);
    requestCatalogueSync();
    reload();
  }

  async function recalculate() {
    if (!storeId) throw new Error("Choose a branch first.");
    const next = await inventoryApi.runReplenishment(storeId);
    adopt(next);
    notice("Fresh suggestions from current stock and sales.");
  }

  async function acceptLines(lines: { id: string; quantity: number }[]) {
    if (!run) throw new Error("No replenishment run loaded.");
    const result = await inventoryApi.acceptReplenishment(run.id, lines);
    adopt(result.run);
    const po = result.purchase_order_ids.length;
    const tr = result.transfer_ids.length;
    notice(
      `${po} draft purchase order${po === 1 ? "" : "s"} and ${tr} transfer request${tr === 1 ? "" : "s"} created. Stock rises only when received.`,
    );
    if (po > 0) sessionStorage.setItem(INVENTORY_TAB_HANDOFF, "purchase-orders");
  }

  async function dismissRow(row: ReplenishmentSuggestion) {
    if (!access.online || busy) return;
    setBusy(true);
    setActionError(null);
    try {
      const next = await inventoryApi.dismissReplenishmentSuggestion(row.id);
      adopt(next);
      setViewing(null);
      notice(`${row.product_name} dismissed.`);
    } catch (caught) {
      setActionError(inventoryError(caught, "Could not dismiss the suggestion."));
    } finally {
      setBusy(false);
    }
  }

  if (!available) {
    return (
      <section className="space-y-[var(--pos-space-4)]">
        <Banner tone="error">
          Business profile is not available on this register. Replenishment stays hidden until the tenant profile is
          verified.
        </Banner>
      </section>
    );
  }

  if (!applicable) {
    return (
      <section className="space-y-[var(--pos-space-4)]">
        <Banner tone="info">Replenishment is not used for this business type.</Banner>
      </section>
    );
  }

  return (
    <section className="space-y-[var(--pos-space-4)]" data-replenishment="panel">
      <ReplenishmentPageHeader
        title={copy.title}
        subtitle={copy.subtitle}
        canManage={canWrite}
        online={access.online}
        onSettings={() => setSettingsOpen(true)}
        onCreate={() => setCreateMode("recalculate")}
        actions={
          canWrite && selected.size > 0 ? (
            <PrimaryButton disabled={!access.online || busy} onClick={() => setCreateMode("accept")}>
              Create orders ({selected.size})
            </PrimaryButton>
          ) : null
        }
      />

      {access.storeId || stores.length <= 1 ? null : (
        <Field label="Branch">
          <select className={control} value={storeId} onChange={(event) => setPicked(event.target.value)}>
            {stores.map((store) => (
              <option key={store.id} value={store.id}>
                {store.name}
              </option>
            ))}
          </select>
        </Field>
      )}

      <p className="text-sm text-zinc-500">
        Suggestions for {branchName}
        {run ? ` · planned ${new Date(run.created_at).toLocaleString()}` : ""}.
        {purchaseValue > 0 ? ` Selected purchase value uses latest unit cost (not shown as zero when missing).` : ""}
      </p>

      {access.online ? null : (
        <Banner tone="info">Replenishment needs a live connection. Unsupported offline writes are never queued as accepted.</Banner>
      )}
      {canWrite ? null : (
        <Banner tone="info">You can view suggestions. Calculating and accepting require inventory manage permission.</Banner>
      )}
      {error ? <Banner tone="error">{error}</Banner> : null}
      {actionError ? <Banner tone="error">{actionError}</Banner> : null}
      {message ? <Banner tone="ok">{message}</Banner> : null}
      {loading ? <p className="text-sm text-zinc-500">Loading…</p> : null}

      <ReplenishmentDataTable
        rows={visible}
        searchPlaceholder={copy.searchPlaceholder}
        query={query}
        onQuery={setQuery}
        filters={tableFilters}
        manage={canWrite}
        online={access.online}
        quantities={quantities}
        selected={selected}
        onToggle={(id, checked) => {
          setSelected((current) => {
            const next = new Set(current);
            if (checked) next.add(id);
            else next.delete(id);
            return next;
          });
        }}
        onQuantity={(id, value) => setQuantities((current) => ({ ...current, [id]: value }))}
        onView={setViewing}
        onAccept={(row) => {
          setSelected(new Set([row.id]));
          setCreateMode("accept");
        }}
        onDismiss={(row) => void dismissRow(row)}
        toolbarActions={
          <ReplenishmentToolbar onRefresh={reload} refreshing={loading} disabled={!access.online} />
        }
      />

      {settingsOpen ? (
        <ReplenishmentSettingsModal
          events={events}
          suppliers={suppliers}
          online={access.online}
          onClose={() => setSettingsOpen(false)}
          onCreateEvent={async (body) => {
            setEvents(await inventoryApi.createReplenishmentEvent(body));
          }}
          onDeleteEvent={async (id) => {
            setEvents(await inventoryApi.deleteReplenishmentEvent(id));
          }}
          onSaveSupplier={async (id, body) => {
            setSuppliers(await inventoryApi.updateReplenishmentSupplierTerms(id, body));
          }}
        />
      ) : null}

      {createMode ? (
        <CreateReplenishmentModal
          mode={createMode}
          pending={scoped.filter((row) => selected.has(row.id) && row.status === "PENDING")}
          quantities={quantities}
          currency={currency}
          online={access.online}
          busy={busy}
          onClose={() => setCreateMode(null)}
          onRecalculate={async () => {
            setBusy(true);
            try {
              await recalculate();
            } catch (caught) {
              throw new Error(inventoryError(caught, "Could not calculate replenishment."));
            } finally {
              setBusy(false);
            }
          }}
          onAccept={async (lines) => {
            setBusy(true);
            try {
              await acceptLines(lines);
            } catch (caught) {
              throw new Error(inventoryError(caught, "Could not create the orders."));
            } finally {
              setBusy(false);
            }
          }}
        />
      ) : null}

      {viewing ? (
        <ReplenishmentDetailsDrawer
          row={viewing}
          currency={currency}
          online={access.online}
          canWrite={canWrite}
          busy={busy}
          onClose={() => setViewing(null)}
          onAccept={async () => {
            setSelected(new Set([viewing.id]));
            setCreateMode("accept");
            setViewing(null);
          }}
          onDismiss={async () => {
            await dismissRow(viewing);
          }}
        />
      ) : null}
    </section>
  );
}
