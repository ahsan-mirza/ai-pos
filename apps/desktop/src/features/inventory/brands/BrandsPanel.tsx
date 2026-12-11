import { useCallback, useMemo, useState } from "react";
import { useCapabilities } from "../../../lib/capabilities";
import { requestCatalogueSync } from "../../checkout/catalog";
import { inventoryApi, inventoryError, type BrandRow } from "../api";
import type { WorkspaceAccess } from "../panels";
import { useResource } from "../resource";
import { Banner } from "../ui";
import { BrandDeleteDialog } from "./BrandDeleteDialog";
import { BrandFormModal } from "./BrandFormModal";
import { brandTableFilters } from "./BrandFilterDrawer";
import { BrandItemAssignment } from "./BrandItemAssignment";
import { BrandsDataTable } from "./BrandsDataTable";
import { BrandsPageHeader } from "./BrandsPageHeader";
import { BrandsToolbar } from "./BrandsToolbar";
import {
  EMPTY_BRAND_FILTERS,
  brandDependencyCount,
  brandPageCopy,
  brandsApplicable,
  brandsForActiveProfile,
  filterBrands,
  showsBrandModels,
  type BrandFilters,
} from "./brandMetrics";

export function BrandsPanel(access: WorkspaceAccess) {
  const { available } = useCapabilities();
  const load = useCallback(() => inventoryApi.brands(), []);
  const { data, error, loading, reload } = useResource(load, access.online);
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<BrandFilters>(EMPTY_BRAND_FILTERS);
  const [editing, setEditing] = useState<BrandRow | "new" | null>(null);
  const [deleting, setDeleting] = useState<BrandRow | null>(null);
  const [blocked, setBlocked] = useState<BrandRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const applicable = brandsApplicable(access.profile);
  const copy = brandPageCopy(access.profile, access.fnb);
  const showModels = showsBrandModels(access.profile);
  const scoped = useMemo(
    () => brandsForActiveProfile(data ?? [], access.profile, available),
    [access.profile, available, data],
  );
  const visible = useMemo(() => filterBrands(scoped, query, filters), [filters, query, scoped]);
  const tableFilters = useMemo(
    () => brandTableFilters(filters, { itemLabel: copy.itemLabel }, setFilters),
    [copy.itemLabel, filters],
  );

  function notice(text: string) {
    setMessage(text);
    setActionError(null);
    requestCatalogueSync();
    reload();
  }

  async function saveBrand(body: { name: string; code: string | null; description: string }) {
    try {
      if (editing === "new" || editing === null) await inventoryApi.createBrand(body);
      else await inventoryApi.updateBrand(editing.id, body);
      setEditing(null);
      notice("Brand saved.");
    } catch (caught) {
      throw new Error(inventoryError(caught, "Could not save this brand."));
    }
  }

  function beginDelete(brand: BrandRow) {
    if (!access.online || !access.catalogAdmin) return;
    setActionError(null);
    if (brandDependencyCount(brand) > 0) {
      setBlocked(brand);
      return;
    }
    setDeleting(brand);
  }

  async function confirmDelete() {
    if (!deleting || !access.online || busy) return;
    setBusy(true);
    setActionError(null);
    try {
      await inventoryApi.deleteBrand(deleting.id);
      setDeleting(null);
      notice(`${deleting.name} was deleted.`);
    } catch (caught) {
      setActionError(inventoryError(caught, "Could not delete this brand."));
    } finally {
      setBusy(false);
    }
  }

  if (!available) {
    return (
      <section className="space-y-[var(--pos-space-4)]">
        <Banner tone="error">
          Business profile is not available on this register. Brands stay hidden until the tenant profile is verified.
        </Banner>
      </section>
    );
  }

  if (!applicable) {
    return (
      <section className="space-y-[var(--pos-space-4)]">
        <Banner tone="info">Brands are not used for this business type.</Banner>
      </section>
    );
  }

  return (
    <section className="space-y-[var(--pos-space-4)]">
      <BrandsPageHeader
        title={copy.title}
        subtitle={copy.subtitle}
        canAdd={access.catalogAdmin}
        online={access.online}
        onAdd={() => setEditing("new")}
      />

      {access.catalogAdmin ? null : (
        <Banner tone="info">
          Brands are shared by every branch. A store-bound sign-in can view them; changing them stays with a user who is not tied to one store.
        </Banner>
      )}
      {error ? <Banner tone="error">{error}</Banner> : null}
      {actionError ? <Banner tone="error">{actionError}</Banner> : null}
      {message ? <Banner tone="ok">{message}</Banner> : null}
      {loading ? <p className="text-sm text-zinc-500">Loading…</p> : null}

      <BrandsDataTable
        rows={visible}
        itemLabel={copy.itemLabel}
        searchPlaceholder={copy.searchPlaceholder}
        showModels={showModels}
        query={query}
        onQuery={setQuery}
        filters={tableFilters}
        canWrite={access.catalogAdmin}
        online={access.online}
        busy={busy}
        onEdit={(brand) => setEditing(brand)}
        onDelete={beginDelete}
        toolbarActions={<BrandsToolbar onRefresh={reload} />}
      />

      {editing ? (
        <BrandFormModal
          brand={editing === "new" ? null : editing}
          online={access.online}
          onClose={() => setEditing(null)}
          onSave={saveBrand}
        />
      ) : null}

      {deleting ? (
        <BrandDeleteDialog
          brand={deleting}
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

      {blocked ? (
        <BrandItemAssignment
          brand={blocked}
          showModels={showModels}
          online={access.online}
          onClose={() => setBlocked(null)}
        />
      ) : null}
    </section>
  );
}
