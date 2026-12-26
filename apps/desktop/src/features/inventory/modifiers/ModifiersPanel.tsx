import type { ModifierGroup, ModifierGroupInput } from "@ai-pos/shared-types";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useCapabilities } from "../../../lib/capabilities";
import { useBusinessCurrency } from "../../checkout/currency";
import { requestCatalogueSync } from "../../checkout/catalog";
import { cachedMenu, cachedProducts, inTauri } from "../../../lib/tauri";
import { inventoryApi, inventoryError, type ProductRow } from "../api";
import { localMenuRows } from "../localCatalog";
import type { WorkspaceAccess } from "../panels";
import { useResource } from "../resource";
import { Banner } from "../ui";
import { ModifierDeleteDialog } from "./ModifierDeleteDialog";
import { ModifierFormModal } from "./ModifierFormModal";
import { modifierTableFilters } from "./ModifierFilterDrawer";
import { ModifiersDataTable } from "./ModifiersDataTable";
import { ModifiersPageHeader } from "./ModifiersPageHeader";
import { ModifiersToolbar } from "./ModifiersToolbar";
import {
  EMPTY_MODIFIER_FILTERS,
  assignedItemCount,
  filterModifiers,
  groupPayload,
  modifierPageCopy,
  modifiersApplicable,
  modifiersForActiveProfile,
  type ModifierFilters,
} from "./modifierMetrics";

export function ModifiersPanel(access: WorkspaceAccess) {
  const { available, enabled } = useCapabilities();
  const currency = useBusinessCurrency();
  const load = useCallback(async () => {
    if (inTauri()) {
      const menu = (await cachedMenu()) as { groups?: ModifierGroup[] };
      if (Array.isArray(menu.groups) && menu.groups.length > 0) return menu.groups;
    }
    return inventoryApi.modifierGroups();
  }, []);
  const { data, error, loading, reload } = useResource(load, true);
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<ModifierFilters>(EMPTY_MODIFIER_FILTERS);
  const [editing, setEditing] = useState<ModifierGroup | "new" | null>(null);
  const [deleting, setDeleting] = useState<ModifierGroup | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const canWrite = access.manage;
  const applicable = modifiersApplicable(access.profile, enabled);
  const copy = modifierPageCopy(access.profile);
  const scoped = useMemo(
    () => modifiersForActiveProfile(data ?? [], access.profile, available, enabled),
    [access.profile, available, data, enabled],
  );
  const visible = useMemo(() => filterModifiers(scoped, query, filters), [filters, query, scoped]);
  const tableFilters = useMemo(
    () => modifierTableFilters(filters, { itemLabel: copy.itemLabel }, setFilters),
    [copy.itemLabel, filters],
  );
  const productNames = useMemo(
    () => new Map(products.map((product) => [product.id, product.name])),
    [products],
  );

  useEffect(() => {
    if (!applicable) return;
    if (inTauri()) {
      void cachedProducts()
        .then((rows) => setProducts(localMenuRows(rows, "")))
        .catch(() => setProducts([]));
      return;
    }
    if (!access.online) return;
    void inventoryApi
      .products({ limit: 500, store_id: access.storeId })
      .then(setProducts)
      .catch(() => setProducts([]));
  }, [access.online, access.storeId, applicable]);

  function notice(text: string) {
    setMessage(text);
    setActionError(null);
    requestCatalogueSync();
    reload();
  }

  async function syncProductLinks(saved: ModifierGroup, linked: Set<string>, previous: ModifierGroup | null) {
    const before = new Set(previous?.product_ids ?? []);
    const changed = [...new Set([...before, ...linked])].filter((id) => before.has(id) !== linked.has(id));
    for (const productId of changed) {
      const current = (data ?? [])
        .filter((item) => item.id !== saved.id && item.product_ids?.includes(productId))
        .map((item) => item.id);
      await inventoryApi.setProductModifierGroups(productId, {
        group_ids: linked.has(productId) ? [...current, saved.id] : current,
      });
    }
  }

  async function saveGroup(body: ModifierGroupInput, linked: Set<string>) {
    try {
      const previous = editing === "new" || editing === null ? null : editing;
      const saved =
        previous === null
          ? await inventoryApi.createModifierGroup(body)
          : await inventoryApi.updateModifierGroup(previous.id, body);
      await syncProductLinks(saved, linked, previous);
      setEditing(null);
      notice("Modifier saved.");
    } catch (caught) {
      throw new Error(inventoryError(caught, "Could not save this modifier."));
    }
  }

  async function toggleActive(group: ModifierGroup) {
    if (!canWrite || !access.online || busy) return;
    setBusy(true);
    setActionError(null);
    try {
      await inventoryApi.updateModifierGroup(group.id, groupPayload(group, !group.is_active));
      notice(`${group.name} is now ${group.is_active ? "inactive" : "active"}.`);
    } catch (caught) {
      setActionError(inventoryError(caught, "Could not update the modifier."));
    } finally {
      setBusy(false);
    }
  }

  async function duplicate(group: ModifierGroup) {
    if (!canWrite || !access.online || busy) return;
    setBusy(true);
    setActionError(null);
    try {
      await inventoryApi.duplicateModifierGroup(group.id);
      notice(`${group.name} was duplicated.`);
    } catch (caught) {
      setActionError(inventoryError(caught, "Could not duplicate the modifier."));
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    if (!deleting || !access.online || busy) return;
    setBusy(true);
    setActionError(null);
    try {
      const detach = assignedItemCount(deleting) > 0;
      await inventoryApi.deleteModifierGroup(deleting.id, detach);
      setDeleting(null);
      notice(`${deleting.name} was deleted.`);
    } catch (caught) {
      setActionError(inventoryError(caught, "Could not delete the modifier."));
    } finally {
      setBusy(false);
    }
  }

  if (!available) {
    return (
      <section className="space-y-[var(--pos-space-4)]">
        <Banner tone="error">
          Business profile is not available on this register. Modifiers stay hidden until the tenant profile is verified.
        </Banner>
      </section>
    );
  }

  if (!applicable) {
    return (
      <section className="space-y-[var(--pos-space-4)]">
        <Banner tone="info">Modifiers are not enabled for this business type.</Banner>
      </section>
    );
  }

  return (
    <section className="space-y-[var(--pos-space-4)]">
      <ModifiersPageHeader
        title={copy.title}
        subtitle={copy.subtitle}
        canAdd={canWrite}
        online={access.online}
        onAdd={() => setEditing("new")}
      />

      {error ? <Banner tone="error">{error}</Banner> : null}
      {actionError ? <Banner tone="error">{actionError}</Banner> : null}
      {message ? <Banner tone="ok">{message}</Banner> : null}
      {loading ? <p className="text-sm text-zinc-500">Loading…</p> : null}

      <ModifiersDataTable
        rows={visible}
        itemLabel={copy.itemLabel}
        searchPlaceholder={copy.searchPlaceholder}
        query={query}
        onQuery={setQuery}
        filters={tableFilters}
        canWrite={canWrite}
        online={access.online}
        busy={busy}
        onEdit={(group) => setEditing(group)}
        onDuplicate={(group) => void duplicate(group)}
        onToggleActive={(group) => void toggleActive(group)}
        onDelete={(group) => {
          setActionError(null);
          setDeleting(group);
        }}
        toolbarActions={
          <ModifiersToolbar
            online={access.online}
            canImportExport={canWrite}
            query={query}
            onRefresh={reload}
            onNotice={notice}
            onChanged={() => {
              requestCatalogueSync();
              reload();
            }}
          />
        }
      />

      {editing ? (
        <ModifierFormModal
          group={editing === "new" ? null : editing}
          products={products}
          groups={scoped}
          currency={currency}
          online={access.online}
          onClose={() => setEditing(null)}
          onSave={saveGroup}
        />
      ) : null}

      {deleting ? (
        <ModifierDeleteDialog
          group={deleting}
          productNames={productNames}
          online={access.online}
          busy={busy}
          error={actionError}
          onClose={() => {
            setDeleting(null);
            setActionError(null);
          }}
          onConfirm={() => void confirmDelete()}
        />
      ) : null}
    </section>
  );
}
