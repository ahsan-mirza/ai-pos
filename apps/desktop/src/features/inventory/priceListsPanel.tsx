import { profileSpec } from "@ai-pos/shared-types";
import { Box, Calendar, CheckCircle2, Tags } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useConfirm } from "../../components/ConfirmDialog";
import { useDebouncedSearch } from "../../components/shell/posControls";
import { useShell } from "../../components/shell/ShellContext";
import { requestCatalogueSync } from "../checkout/catalog";
import { activeStore, useBusinessCurrency } from "../checkout/currency";
import {
  inventoryApi,
  inventoryError,
  type PriceListGroupRow,
  type PriceListRow,
  type StoreRow,
} from "./api";
import {
  EMPTY_PRICE_LIST_FILTERS,
  filterPriceLists,
  PriceListFormModal,
  PriceListGroupModal,
  PriceListImportExport,
  PriceListItemEditor,
  PriceListMetricCard,
  PriceListMetricGrid,
  priceListMetrics,
  PriceListsDataTable,
  PriceListsPageHeader,
  PriceListToolbar,
  priceListTableFilters,
  type PriceListFilters,
} from "./priceLists";
import { useResource } from "./resource";
import { Banner } from "./ui";

type Access = {
  online: boolean;
  storeId: string | null;
  manage: boolean;
  catalogAdmin: boolean;
  canPrice: boolean;
  profile: string;
};

export function PriceListsPanel(access: Access) {
  const confirm = useConfirm();
  const { navigate } = useShell();
  const currency = useBusinessCurrency();
  const store = activeStore();
  const canManage = (access.canPrice || access.manage) && access.online;
  const load = useCallback(() => inventoryApi.priceLists(), []);
  const { data, error, loading, reload } = useResource(load, access.online && (access.canPrice || access.manage));
  const [q, setQ] = useState("");
  const { debounced, flush } = useDebouncedSearch(q);
  const [filters, setFilters] = useState<PriceListFilters>(EMPTY_PRICE_LIST_FILTERS);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [stores, setStores] = useState<StoreRow[]>([]);
  const [groups, setGroups] = useState<PriceListGroupRow[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<PriceListRow | "new" | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [io, setIo] = useState<{ id: string; name: string; mode: "import" | "export" } | null>(null);
  const [groupModal, setGroupModal] = useState<PriceListGroupRow | "new" | null>(null);

  useEffect(() => {
    if (!access.online || !(access.catalogAdmin || access.canPrice || access.manage)) return;
    void inventoryApi.stores().then(setStores).catch(() => setStores([]));
  }, [access.catalogAdmin, access.canPrice, access.manage, access.online]);

  useEffect(() => {
    if (!access.online || !(access.canPrice || access.manage)) return;
    void inventoryApi
      .priceListGroups()
      .then(setGroups)
      .catch(() => setGroups([]));
  }, [access.canPrice, access.manage, access.online]);

  const lists = data ?? [];
  const metrics = useMemo(() => priceListMetrics(lists), [lists]);
  const visible = useMemo(() => filterPriceLists(lists, debounced, filters), [debounced, filters, lists]);
  const tableFilters = useMemo(
    () => priceListTableFilters(filters, { stores, groups }, setFilters),
    [filters, groups, stores],
  );
  const branchLabel = `${store.name || "Branch"} · ${profileSpec(access.profile).shortLabel}`;
  const selectedList = useMemo(() => {
    if (selectedIds.size !== 1) return null;
    const id = [...selectedIds][0];
    return lists.find((row) => row.id === id) ?? null;
  }, [lists, selectedIds]);

  if (!access.canPrice && !access.manage) {
    return <Banner tone="info">Price lists need pricing permission.</Banner>;
  }

  function saved(text: string) {
    setMessage(text);
    setFormError(null);
    setEditing(null);
    setIo(null);
    setGroupModal(null);
    requestCatalogueSync();
    reload();
    void inventoryApi
      .priceListGroups()
      .then(setGroups)
      .catch(() => undefined);
  }

  async function remove(list: PriceListRow) {
    if (!canManage) return;
    const ok = await confirm({
      title: `Delete ${list.name}?`,
      message: "Products keep their regular selling price. This list is removed.",
      confirmLabel: "Delete",
      tone: "danger",
    });
    if (!ok) return;
    setBusy(true);
    setFormError(null);
    try {
      await inventoryApi.deletePriceList(list.id);
      if (openId === list.id) setOpenId(null);
      saved(`${list.name} was deleted.`);
    } catch (caught) {
      setFormError(inventoryError(caught, "Could not delete the price list."));
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(list: PriceListRow, active = !list.is_active) {
    if (!canManage) return;
    setBusy(true);
    setFormError(null);
    try {
      await inventoryApi.updatePriceList(list.id, {
        name: list.name,
        scope: list.scope,
        scope_id: list.scope_id ?? null,
        valid_from: list.valid_from,
        valid_to: list.valid_to,
        priority: list.priority ?? 0,
        is_active: active,
      });
      saved(`${list.name} is now ${active ? "active" : "inactive"}.`);
    } catch (caught) {
      setFormError(inventoryError(caught, "Could not update availability."));
    } finally {
      setBusy(false);
    }
  }

  async function duplicate(list: PriceListRow) {
    if (!canManage) return;
    setBusy(true);
    setFormError(null);
    try {
      const detail = await inventoryApi.priceList(list.id);
      const created = await inventoryApi.createPriceList({
        name: `${list.name} (copy)`,
        scope: list.scope,
        scope_id: list.scope_id ?? null,
        valid_from: list.valid_from,
        valid_to: list.valid_to,
        priority: list.priority ?? 0,
        is_active: false,
      });
      if (detail.lines.length > 0) {
        await inventoryApi.putPriceListItems(
          created.id,
          detail.lines.map((line) => ({
            product_id: line.product_id,
            price_cents: line.price_cents,
            discount_bps: line.discount_bps,
            min_qty: line.min_qty,
            volume_breaks: line.volume_breaks ?? [],
          })),
        );
      }
      saved(`${created.name} created.`);
      setOpenId(created.id);
    } catch (caught) {
      setFormError(inventoryError(caught, "Could not duplicate the price list."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-[var(--pos-space-4)]">
      <PriceListsPageHeader
        branchLabel={branchLabel}
        canChangeStore={false}
        onViewPos={() => navigate("checkout")}
      />
      <PriceListMetricGrid>
        <PriceListMetricCard label="Total price lists" value={metrics.total} icon={Tags} tone="emerald" />
        <PriceListMetricCard label="Active" value={metrics.active} icon={CheckCircle2} tone="violet" />
        <PriceListMetricCard label="Scheduled" value={metrics.scheduled} icon={Calendar} tone="orange" />
        <PriceListMetricCard label="Inactive" value={metrics.inactive} icon={Box} tone="zinc" />
      </PriceListMetricGrid>
      {access.online ? null : <Banner tone="info">Connect to manage price lists. Offline viewing is limited.</Banner>}
      {error ? <Banner tone="error">{error}</Banner> : null}
      {formError ? <Banner tone="error">{formError}</Banner> : null}
      {message ? <Banner tone="ok">{message}</Banner> : null}
      {loading ? <p className="text-sm text-zinc-500">Loading price lists…</p> : null}
      <PriceListsDataTable
        rows={visible}
        query={q}
        onQuery={setQ}
        onSearchCommit={() => flush()}
        filters={tableFilters}
        canManage={canManage}
        online={access.online}
        busy={busy}
        selected={selectedIds}
        onToggleSelected={(id) =>
          setSelectedIds((current) => {
            const next = new Set(current);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
          })
        }
        onToggleAll={(ids, select) =>
          setSelectedIds((current) => {
            const next = new Set(current);
            for (const id of ids) {
              if (select) next.add(id);
              else next.delete(id);
            }
            return next;
          })
        }
        onView={(row) => setOpenId(row.id)}
        onEdit={(row) => setEditing(row)}
        onDuplicate={(row) => void duplicate(row)}
        onToggleActive={(row) => void toggleActive(row)}
        onDelete={(row) => void remove(row)}
        onAvailabilityChange={(row, active) => void toggleActive(row, active)}
        toolbarActions={
          <PriceListToolbar
            canManage={canManage}
            online={access.online}
            selectedCount={selectedIds.size}
            onRefresh={() => reload()}
            onImport={() => {
              if (!selectedList) return;
              setIo({ id: selectedList.id, name: selectedList.name, mode: "import" });
            }}
            onExport={() => {
              if (!selectedList) return;
              setIo({ id: selectedList.id, name: selectedList.name, mode: "export" });
            }}
            onCreate={() => setEditing("new")}
            onManageGroups={() => setGroupModal("new")}
          />
        }
      />
      <p className="sr-only">
        Currency {currency}. {lists.length} lists loaded for KPIs.
      </p>
      {editing ? (
        <PriceListFormModal
          initial={editing === "new" ? null : editing}
          stores={stores}
          groups={groups}
          online={access.online}
          profile={access.profile}
          storeId={access.storeId}
          onClose={() => setEditing(null)}
          onSaved={(list, text) => {
            saved(text);
            if (editing === "new") setOpenId(list.id);
          }}
        />
      ) : null}
      {openId ? (
        <PriceListItemEditor
          listId={openId}
          canManage={canManage}
          storeId={access.storeId}
          online={access.online}
          profile={access.profile}
          onClose={() => setOpenId(null)}
          onMessage={setMessage}
          onChanged={() => {
            requestCatalogueSync();
            reload();
          }}
        />
      ) : null}
      {io ? (
        <PriceListImportExport
          listId={io.id}
          listName={io.name}
          mode={io.mode}
          online={access.online}
          onClose={() => setIo(null)}
          onDone={(text) => saved(text)}
        />
      ) : null}
      {groupModal ? (
        <PriceListGroupModal
          initial={groupModal === "new" ? null : groupModal}
          online={access.online}
          onClose={() => setGroupModal(null)}
          onSaved={(_group, text) => saved(text)}
        />
      ) : null}
    </section>
  );
}
