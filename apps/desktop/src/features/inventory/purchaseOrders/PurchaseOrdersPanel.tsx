import type { PurchaseOrderCreate, ReceiveRequest } from "@ai-pos/shared-types";
import { useCallback, useMemo, useState } from "react";
import { useCapabilities } from "../../../lib/capabilities";
import { requestCatalogueSync } from "../../checkout/catalog";
import { useBusinessCurrency } from "../../checkout/currency";
import { inventoryApi, inventoryError, type PurchaseOrder } from "../api";
import type { WorkspaceAccess } from "../panels";
import { useResource } from "../resource";
import { Banner } from "../ui";
import { PurchaseOrderDetailsDrawer } from "./PurchaseOrderDetailsDrawer";
import { purchaseOrderTableFilters } from "./PurchaseOrderFilterDrawer";
import { PurchaseOrderFormModal } from "./PurchaseOrderFormModal";
import { PurchaseOrdersDataTable } from "./PurchaseOrdersDataTable";
import { PurchaseOrdersPageHeader } from "./PurchaseOrdersPageHeader";
import { PurchaseOrdersToolbar } from "./PurchaseOrdersToolbar";
import {
  EMPTY_PO_FILTERS,
  filterPurchaseOrders,
  purchaseOrderPageCopy,
  purchaseOrdersApplicable,
  purchaseOrdersForActiveProfile,
  type PurchaseOrderFilters,
} from "./purchaseOrderMetrics";

export function PurchaseOrdersPanel(access: WorkspaceAccess) {
  const { available } = useCapabilities();
  const currency = useBusinessCurrency();
  const load = useCallback(() => inventoryApi.purchaseOrders(access.storeId), [access.storeId]);
  const { data, error, loading, reload } = useResource(load, access.online);
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<PurchaseOrderFilters>(EMPTY_PO_FILTERS);
  const [creating, setCreating] = useState(false);
  const [open, setOpen] = useState<PurchaseOrder | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const canWrite = Boolean(access.manage && access.storeId);
  const applicable = purchaseOrdersApplicable(access.profile);
  const copy = purchaseOrderPageCopy(access.profile, access.fnb);
  const rows = data?.rows ?? [];
  const scoped = useMemo(
    () => purchaseOrdersForActiveProfile(rows, access.profile, available),
    [access.profile, available, rows],
  );
  const visible = useMemo(() => filterPurchaseOrders(scoped, query, filters), [filters, query, scoped]);
  const tableFilters = useMemo(() => purchaseOrderTableFilters(filters, setFilters), [filters]);

  function notice(text: string) {
    setMessage(text);
    setActionError(null);
    requestCatalogueSync();
    reload();
  }

  async function openOrder(order: PurchaseOrder) {
    setActionError(null);
    try {
      const detail = await inventoryApi.purchaseOrder(order.id);
      setOpen(detail);
    } catch (caught) {
      setActionError(inventoryError(caught, "Could not open the purchase order."));
    }
  }

  async function createOrder(body: PurchaseOrderCreate) {
    try {
      await inventoryApi.createPurchaseOrder(body);
      setCreating(false);
      notice("Draft purchase order saved.");
    } catch (caught) {
      throw new Error(inventoryError(caught, "Could not create the order."));
    }
  }

  async function placeOrder(order: PurchaseOrder) {
    if (!access.online || busy) return;
    setBusy(true);
    setActionError(null);
    try {
      const next = await inventoryApi.placePurchaseOrder(order.id);
      setOpen(next);
      notice(`${next.number} was placed.`);
    } catch (caught) {
      setActionError(inventoryError(caught, "Could not place the order."));
    } finally {
      setBusy(false);
    }
  }

  async function cancelOrder(order: PurchaseOrder) {
    if (!access.online || busy) return;
    setBusy(true);
    setActionError(null);
    try {
      const next = await inventoryApi.cancelPurchaseOrder(order.id);
      setOpen(next);
      notice(`${next.number} was cancelled.`);
    } catch (caught) {
      setActionError(inventoryError(caught, "Could not cancel the order."));
    } finally {
      setBusy(false);
    }
  }

  async function saveDraft(lines: PurchaseOrderCreate["lines"]) {
    if (!open) return;
    const next = await inventoryApi.updatePurchaseOrder(open.id, {
      supplier_name: open.supplier_name,
      destination_store_id: open.destination_store_id,
      expected_at: open.expected_at,
      notes: open.notes,
      lines,
    });
    setOpen(next);
    notice("Draft purchase order updated.");
  }

  async function receiveOrder(body: ReceiveRequest) {
    if (!open) return;
    const next = await inventoryApi.receivePurchaseOrder(open.id, body);
    setOpen(next);
    notice("Goods received through the existing receiving service.");
  }

  if (!available) {
    return (
      <section className="space-y-[var(--pos-space-4)]">
        <Banner tone="error">
          Business profile is not available on this register. Purchase orders stay hidden until the tenant profile is
          verified.
        </Banner>
      </section>
    );
  }

  if (!applicable) {
    return (
      <section className="space-y-[var(--pos-space-4)]">
        <Banner tone="info">Purchase orders are not available for this business type.</Banner>
      </section>
    );
  }

  return (
    <section className="space-y-[var(--pos-space-4)]">
      <PurchaseOrdersPageHeader
        title={copy.title}
        subtitle={copy.subtitle}
        canAdd={canWrite}
        online={access.online}
        onAdd={() => setCreating(true)}
      />

      <Banner tone="info">
        Creating or placing an order does not increase stock. Stock moves when goods are received.
      </Banner>
      {!access.online ? <Banner tone="info">Purchase-order receiving needs a connection.</Banner> : null}
      {!access.storeId ? (
        <Banner tone="info">Sign in with a store to create purchase orders for that receiving location.</Banner>
      ) : null}
      {error ? <Banner tone="error">{error}</Banner> : null}
      {actionError ? <Banner tone="error">{actionError}</Banner> : null}
      {message ? <Banner tone="ok">{message}</Banner> : null}
      {loading ? <p className="text-sm text-zinc-500">Loading…</p> : null}

      <PurchaseOrdersDataTable
        rows={visible}
        currency={currency}
        searchPlaceholder={copy.searchPlaceholder}
        query={query}
        onQuery={setQuery}
        filters={tableFilters}
        canWrite={canWrite}
        online={access.online}
        busy={busy}
        onOpen={(order) => void openOrder(order)}
        onPlace={(order) => void placeOrder(order)}
        onReceive={(order) => void openOrder(order)}
        onCancel={(order) => void cancelOrder(order)}
        toolbarActions={<PurchaseOrdersToolbar onRefresh={reload} />}
      />

      {creating && access.storeId ? (
        <PurchaseOrderFormModal
          storeId={access.storeId}
          online={access.online}
          currency={currency}
          itemLabel={copy.itemLabel}
          onClose={() => setCreating(false)}
          onSave={createOrder}
        />
      ) : null}

      {open ? (
        <PurchaseOrderDetailsDrawer
          order={open}
          currency={currency}
          pharmacy={access.pharmacy}
          online={access.online}
          canWrite={canWrite}
          busy={busy}
          error={actionError}
          onClose={() => setOpen(null)}
          onSaveDraft={saveDraft}
          onPlace={() => placeOrder(open)}
          onReceive={receiveOrder}
          onCancel={() => cancelOrder(open)}
        />
      ) : null}
    </section>
  );
}
