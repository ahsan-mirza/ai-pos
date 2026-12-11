import type { StockTransfer, TransferCreate, TransferShip } from "@ai-pos/shared-types";
import { useCallback, useMemo, useState } from "react";
import { useCapabilities } from "../../../lib/capabilities";
import { requestCatalogueSync } from "../../checkout/catalog";
import { inventoryApi, inventoryError } from "../api";
import type { WorkspaceAccess } from "../panels";
import { useResource } from "../resource";
import { Banner } from "../ui";
import { TransferApprovalPanel } from "./TransferApprovalPanel";
import { TransferDetailsDrawer } from "./TransferDetailsDrawer";
import { TransferFormModal } from "./TransferFormModal";
import { transferTableFilters } from "./TransferFilterDrawer";
import { TransfersDataTable } from "./TransfersDataTable";
import { TransfersPageHeader } from "./TransfersPageHeader";
import { TransfersToolbar } from "./TransfersToolbar";
import {
  EMPTY_TRANSFER_FILTERS,
  buildShipPayload,
  filterTransfers,
  transferPageCopy,
  transfersApplicable,
  transfersForActiveProfile,
  type TransferFilters,
} from "./transferMetrics";

export function TransfersPanel(access: WorkspaceAccess) {
  const { available } = useCapabilities();
  const load = useCallback(() => inventoryApi.transfers(access.storeId), [access.storeId]);
  const storesLoad = useCallback(() => inventoryApi.stores(), []);
  const { data, error, loading, reload } = useResource(load, access.online);
  const stores = useResource(storesLoad, access.online);
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<TransferFilters>(EMPTY_TRANSFER_FILTERS);
  const [creating, setCreating] = useState(false);
  const [open, setOpen] = useState<StockTransfer | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const canWrite = Boolean(access.manage);
  const applicable = transfersApplicable(access.profile);
  const copy = transferPageCopy(access.profile, access.fnb);
  const rows = data?.rows ?? [];
  const scoped = useMemo(
    () => transfersForActiveProfile(rows, access.profile, available),
    [access.profile, available, rows],
  );
  const visible = useMemo(() => filterTransfers(scoped, query, filters), [filters, query, scoped]);
  const tableFilters = useMemo(
    () => transferTableFilters(filters, stores.data ?? [], setFilters),
    [filters, stores.data],
  );

  function notice(text: string) {
    setMessage(text);
    setActionError(null);
    requestCatalogueSync();
    reload();
  }

  async function openTransfer(transfer: StockTransfer) {
    setActionError(null);
    try {
      const detail = await inventoryApi.transfer(transfer.id);
      setOpen(detail);
    } catch (caught) {
      setActionError(inventoryError(caught, "Could not open the transfer."));
    }
  }

  async function createTransfer(body: TransferCreate) {
    try {
      const created = await inventoryApi.createTransfer(body);
      setCreating(false);
      notice(`${created.number} requested. Stock leaves the source when it ships.`);
      setOpen(created);
    } catch (caught) {
      throw new Error(inventoryError(caught, "Could not request the transfer."));
    }
  }

  async function shipTransfer(transfer: StockTransfer, body?: TransferShip) {
    if (!access.online || busy) return;
    if (access.serialized && transfer.lines.some((line) => line.is_serialized) && !body) {
      await openTransfer(transfer);
      return;
    }
    setBusy(true);
    setActionError(null);
    try {
      const next = await inventoryApi.shipTransfer(transfer.id, body ?? buildShipPayload(transfer, {}));
      setOpen(next);
      notice(`${next.number} shipped from the source store.`);
    } catch (caught) {
      setActionError(inventoryError(caught, "Could not ship the transfer."));
    } finally {
      setBusy(false);
    }
  }

  async function receiveTransfer(transfer: StockTransfer) {
    if (!access.online || busy) return;
    setBusy(true);
    setActionError(null);
    try {
      const next = await inventoryApi.receiveTransfer(transfer.id);
      setOpen(next);
      notice(`${next.number} received at the destination.`);
    } catch (caught) {
      setActionError(inventoryError(caught, "Could not receive the transfer."));
    } finally {
      setBusy(false);
    }
  }

  async function cancelTransfer(transfer: StockTransfer) {
    if (!access.online || busy) return;
    setBusy(true);
    setActionError(null);
    try {
      const next = await inventoryApi.cancelTransfer(transfer.id);
      setOpen(next);
      notice(`${next.number} was cancelled.`);
    } catch (caught) {
      setActionError(inventoryError(caught, "This transfer can no longer be cancelled."));
    } finally {
      setBusy(false);
    }
  }

  if (!available) {
    return (
      <section className="space-y-[var(--pos-space-4)]">
        <Banner tone="error">
          Business profile is not available on this register. Transfers stay hidden until the tenant profile is verified.
        </Banner>
      </section>
    );
  }

  if (!applicable) {
    return (
      <section className="space-y-[var(--pos-space-4)]">
        <Banner tone="info">Transfers are not available for this business profile.</Banner>
      </section>
    );
  }

  return (
    <section className="space-y-[var(--pos-space-4)]" data-transfers="panel">
      <TransfersPageHeader
        title={copy.title}
        subtitle={copy.subtitle}
        canAdd={canWrite}
        online={access.online}
        onAdd={() => setCreating(true)}
      />

      <TransferApprovalPanel />
      {access.pharmacy ? (
        <Banner tone="info">
          A pharmacy transfer arrives unreleased. It cannot be sold until an authorized pharmacist releases that
          destination lot. Only eligible released stock can leave the source.
        </Banner>
      ) : null}
      {access.online ? null : (
        <Banner tone="info">Transfers need a live connection. Unsupported offline writes are never queued as accepted.</Banner>
      )}
      {canWrite ? null : (
        <Banner tone="info">You can view transfers. Creating, shipping and receiving require inventory manage permission.</Banner>
      )}
      {error ? <Banner tone="error">{error}</Banner> : null}
      {actionError ? <Banner tone="error">{actionError}</Banner> : null}
      {message ? <Banner tone="ok">{message}</Banner> : null}
      {loading ? <p className="text-sm text-zinc-500">Loading…</p> : null}

      <TransfersDataTable
        rows={visible}
        searchPlaceholder={copy.searchPlaceholder}
        query={query}
        onQuery={setQuery}
        filters={tableFilters}
        manage={canWrite}
        online={access.online}
        onView={(transfer) => void openTransfer(transfer)}
        onShip={(transfer) => void shipTransfer(transfer)}
        onReceive={(transfer) => void receiveTransfer(transfer)}
        onCancel={(transfer) => void cancelTransfer(transfer)}
        toolbarActions={<TransfersToolbar onRefresh={reload} refreshing={loading} disabled={!access.online} />}
      />

      {creating ? (
        <TransferFormModal
          stores={stores.data ?? []}
          defaultSourceId={access.storeId ?? ""}
          online={access.online}
          itemLabel={copy.itemLabel}
          onClose={() => setCreating(false)}
          onSave={createTransfer}
        />
      ) : null}

      {open ? (
        <TransferDetailsDrawer
          transfer={open}
          serialized={access.serialized}
          online={access.online}
          canWrite={canWrite}
          busy={busy}
          error={actionError}
          onClose={() => setOpen(null)}
          onShip={async (body) => {
            await shipTransfer(open, body);
          }}
          onReceive={async () => {
            await receiveTransfer(open);
          }}
          onCancel={async () => {
            await cancelTransfer(open);
          }}
        />
      ) : null}
    </section>
  );
}
