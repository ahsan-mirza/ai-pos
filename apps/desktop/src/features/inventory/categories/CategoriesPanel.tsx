import { useCallback, useMemo, useState } from "react";
import { useCapabilities } from "../../../lib/capabilities";
import { requestCatalogueSync } from "../../checkout/catalog";
import {
  inventoryApi,
  inventoryError,
  type CategoryAssignedModel,
  type CategoryRow,
  type SubCategoryRow,
} from "../api";
import { useResource } from "../resource";
import type { WorkspaceAccess } from "../panels";
import { Banner } from "../ui";
import { CategoryDataTable } from "./CategoryDataTable";
import { CategoryDeleteDialog } from "./CategoryDeleteDialog";
import { CategoryFormModal, type CategoryFormTarget } from "./CategoryFormModal";
import { categoryTableFilters } from "./CategoryFilterDrawer";
import { CategoryItemAssignment } from "./CategoryItemAssignment";
import { CategoryPageHeader } from "./CategoryPageHeader";
import { CategoryToolbar } from "./CategoryToolbar";
import {
  EMPTY_CATEGORY_FILTERS,
  categoriesForActiveProfile,
  categoryPageCopy,
  destinationCategories,
  filterCategories,
  type CategoryFilters,
} from "./categoryMetrics";

export function CategoriesPanel(access: WorkspaceAccess) {
  const { available } = useCapabilities();
  const load = useCallback(() => inventoryApi.categories(), []);
  const { data, error, loading, reload } = useResource(load, access.online);
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<CategoryFilters>(EMPTY_CATEGORY_FILTERS);
  const [editing, setEditing] = useState<CategoryFormTarget | null>(null);
  const [deleting, setDeleting] = useState<CategoryRow | null>(null);
  const [moving, setMoving] = useState<{ category: CategoryRow; models: CategoryAssignedModel[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const copy = categoryPageCopy(access.profile, access.fnb);
  const scoped = useMemo(
    () => categoriesForActiveProfile(data ?? [], access.profile, available),
    [access.profile, available, data],
  );
  const visible = useMemo(() => filterCategories(scoped, query, filters), [filters, query, scoped]);
  const tableFilters = useMemo(
    () => categoryTableFilters(filters, { itemLabel: copy.itemLabel }, setFilters),
    [copy.itemLabel, filters],
  );

  function notice(text: string) {
    setMessage(text);
    setActionError(null);
    requestCatalogueSync();
    reload();
  }

  async function saveTarget(
    target: CategoryFormTarget,
    body: { name: string; code: string | null; description: string; is_active: boolean },
  ) {
    try {
      if (target.kind === "category") {
        if (target.category) await inventoryApi.updateCategory(target.category.id, body);
        else await inventoryApi.createCategory(body);
      } else if (target.sub) {
        await inventoryApi.updateSubCategory(target.sub.id, body);
      } else {
        await inventoryApi.createSubCategory(target.category.id, body);
      }
      setEditing(null);
      notice(target.kind === "sub" ? "Sub-category saved." : "Category saved.");
    } catch (caught) {
      throw new Error(inventoryError(caught, "Could not save this category."));
    }
  }

  async function toggleActive(category: CategoryRow) {
    if (!access.online || !access.catalogAdmin || busy) return;
    setBusy(true);
    setActionError(null);
    try {
      await inventoryApi.updateCategory(category.id, { is_active: category.is_active === false });
      notice(`${category.name} is now ${category.is_active === false ? "active" : "inactive"}.`);
    } catch (caught) {
      setActionError(inventoryError(caught, "Could not update category status."));
    } finally {
      setBusy(false);
    }
  }

  async function beginDelete(category: CategoryRow) {
    if (!access.online || !access.catalogAdmin) return;
    setActionError(null);
    setBusy(true);
    try {
      const preview = await inventoryApi.assignedCategoryModels(category.id);
      if (preview.model_count > 0) {
        setMoving({ category, models: preview.models });
        setBusy(false);
        return;
      }
      setDeleting(category);
    } catch (caught) {
      setActionError(inventoryError(caught, "Could not check category dependencies."));
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    if (!deleting || !access.online || busy) return;
    setBusy(true);
    setActionError(null);
    try {
      await inventoryApi.deleteCategory(deleting.id);
      setDeleting(null);
      notice(`${deleting.name} was deleted.`);
    } catch (caught) {
      setActionError(inventoryError(caught, "Could not delete this category."));
    } finally {
      setBusy(false);
    }
  }

  async function confirmMove(destinationCategoryId: string, eventId: string) {
    if (!moving || !access.online) return;
    await inventoryApi.moveAndDeleteCategory(moving.category.id, {
      destination_category_id: destinationCategoryId,
      event_id: eventId,
    });
    const name = moving.category.name;
    setMoving(null);
    notice(`${name} was moved and deleted.`);
  }

  if (!available) {
    return (
      <section className="space-y-[var(--pos-space-4)]">
        <Banner tone="error">
          Business profile is not available on this register. Categories stay hidden until the tenant profile is verified.
        </Banner>
      </section>
    );
  }

  return (
    <section className="space-y-[var(--pos-space-4)]">
      <CategoryPageHeader
        title={copy.title}
        subtitle={copy.subtitle}
        canAdd={access.catalogAdmin}
        online={access.online}
        onAdd={() => setEditing({ kind: "category", category: null })}
      />

      {access.catalogAdmin ? null : (
        <Banner tone="info">
          Categories are shared by every branch. A store-bound sign-in can view them; changing them stays with a user who is not tied to one store.
        </Banner>
      )}
      {error ? <Banner tone="error">{error}</Banner> : null}
      {actionError ? <Banner tone="error">{actionError}</Banner> : null}
      {message ? <Banner tone="ok">{message}</Banner> : null}
      {loading ? <p className="text-sm text-zinc-500">Loading…</p> : null}

      <CategoryDataTable
        rows={visible}
        itemLabel={copy.itemLabel}
        query={query}
        onQuery={setQuery}
        filters={tableFilters}
        canWrite={access.catalogAdmin}
        online={access.online}
        busy={busy}
        onEdit={(category) => setEditing({ kind: "category", category })}
        onAddSub={(category) => setEditing({ kind: "sub", category, sub: null })}
        onToggleActive={(category) => void toggleActive(category)}
        onDelete={(category) => void beginDelete(category)}
        toolbarActions={<CategoryToolbar onRefresh={reload} />}
      />

      {editing ? (
        <CategoryFormModal
          target={editing}
          online={access.online}
          onClose={() => setEditing(null)}
          onSave={(body) => saveTarget(editing, body)}
        />
      ) : null}

      {deleting ? (
        <CategoryDeleteDialog
          category={deleting}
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

      {moving ? (
        <CategoryItemAssignment
          category={moving.category}
          models={moving.models}
          destinations={destinationCategories(scoped, moving.category.id)}
          online={access.online}
          onClose={() => setMoving(null)}
          onConfirm={async (destinationCategoryId, eventId) => {
            try {
              await confirmMove(destinationCategoryId, eventId);
            } catch (caught) {
              throw new Error(inventoryError(caught, "Could not move the assigned items."));
            }
          }}
        />
      ) : null}
    </section>
  );
}

export type { CategoryFormTarget, SubCategoryRow };
