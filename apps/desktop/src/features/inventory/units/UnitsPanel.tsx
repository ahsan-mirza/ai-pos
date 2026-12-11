import { useCallback, useMemo, useState } from "react";
import { useCapabilities } from "../../../lib/capabilities";
import { requestCatalogueSync } from "../../checkout/catalog";
import { inventoryApi, inventoryError, type UnitRow } from "../api";
import type { WorkspaceAccess } from "../panels";
import { useResource } from "../resource";
import { Banner } from "../ui";
import { UnitDeleteDialog } from "./UnitDeleteDialog";
import { UnitFormModal } from "./UnitFormModal";
import { unitTableFilters } from "./UnitFilterDrawer";
import { UnitsDataTable } from "./UnitsDataTable";
import { UnitsPageHeader } from "./UnitsPageHeader";
import { UnitsToolbar } from "./UnitsToolbar";
import {
  EMPTY_UNIT_FILTERS,
  filterUnits,
  unitPageCopy,
  unitsApplicable,
  unitsForActiveProfile,
  type UnitFilters,
} from "./unitMetrics";

export function UnitsPanel(access: WorkspaceAccess) {
  const { available } = useCapabilities();
  const load = useCallback(() => inventoryApi.units(), []);
  const { data, error, loading, reload } = useResource(load, access.online);
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<UnitFilters>(EMPTY_UNIT_FILTERS);
  const [editing, setEditing] = useState<UnitRow | "new" | null>(null);
  const [deleting, setDeleting] = useState<UnitRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const canWrite = access.manage;
  const applicable = unitsApplicable(access.profile);
  const copy = unitPageCopy(access.profile, access.fnb);
  const scoped = useMemo(
    () => unitsForActiveProfile(data ?? [], access.profile, available),
    [access.profile, available, data],
  );
  const visible = useMemo(() => filterUnits(scoped, query, filters), [filters, query, scoped]);
  const tableFilters = useMemo(() => unitTableFilters(filters, setFilters), [filters]);

  function notice(text: string) {
    setMessage(text);
    setActionError(null);
    requestCatalogueSync();
    reload();
  }

  async function saveUnit(body: Record<string, unknown>) {
    try {
      if (editing === "new" || editing === null) await inventoryApi.createUnit(body);
      else if (editing.id) await inventoryApi.updateUnit(editing.id, body);
      else throw new Error("This unit cannot be edited.");
      setEditing(null);
      notice("Unit saved.");
    } catch (caught) {
      throw new Error(inventoryError(caught, "Could not save this unit."));
    }
  }

  async function toggleActive(unit: UnitRow) {
    if (!canWrite || !access.online || busy || unit.is_system || !unit.id) return;
    setBusy(true);
    setActionError(null);
    try {
      await inventoryApi.updateUnit(unit.id, { is_active: !unit.is_active });
      notice(`${unit.name} is now ${unit.is_active ? "inactive" : "active"}.`);
    } catch (caught) {
      setActionError(inventoryError(caught, "Could not update the unit."));
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    if (!deleting?.id || !access.online || busy) return;
    if ((deleting.products ?? 0) > 0) return;
    setBusy(true);
    setActionError(null);
    try {
      await inventoryApi.deleteUnit(deleting.id);
      setDeleting(null);
      notice(`${deleting.name} was deleted.`);
    } catch (caught) {
      setActionError(inventoryError(caught, "Could not delete the unit."));
    } finally {
      setBusy(false);
    }
  }

  if (!available) {
    return (
      <section className="space-y-[var(--pos-space-4)]">
        <Banner tone="error">
          Business profile is not available on this register. Units stay hidden until the tenant profile is verified.
        </Banner>
      </section>
    );
  }

  if (!applicable) {
    return (
      <section className="space-y-[var(--pos-space-4)]">
        <Banner tone="info">Units are not used for this business type.</Banner>
      </section>
    );
  }

  return (
    <section className="space-y-[var(--pos-space-4)]">
      <UnitsPageHeader
        title={copy.title}
        subtitle={copy.subtitle}
        canAdd={canWrite}
        online={access.online}
        onAdd={() => setEditing("new")}
      />

      <Banner tone="info">
        A unit factor is how many pieces it contains. Changing a unit later renames it; it does not rewrite old sales.
      </Banner>
      {error ? <Banner tone="error">{error}</Banner> : null}
      {actionError ? <Banner tone="error">{actionError}</Banner> : null}
      {message ? <Banner tone="ok">{message}</Banner> : null}
      {loading ? <p className="text-sm text-zinc-500">Loading units…</p> : null}

      <UnitsDataTable
        rows={visible}
        searchPlaceholder={copy.searchPlaceholder}
        query={query}
        onQuery={setQuery}
        filters={tableFilters}
        canWrite={canWrite}
        online={access.online}
        busy={busy}
        onEdit={(unit) => setEditing(unit)}
        onToggleActive={(unit) => void toggleActive(unit)}
        onDelete={(unit) => setDeleting(unit)}
        toolbarActions={<UnitsToolbar onRefresh={reload} />}
      />

      {editing ? (
        <UnitFormModal
          unit={editing === "new" ? null : editing}
          online={access.online}
          onClose={() => setEditing(null)}
          onSave={saveUnit}
        />
      ) : null}

      {deleting ? (
        <UnitDeleteDialog
          unit={deleting}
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
