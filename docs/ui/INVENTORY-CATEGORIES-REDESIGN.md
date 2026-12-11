# Inventory Categories Redesign (Screen 02.6)

Status: **PASSED WITH LIMITATIONS**

Route: register `view === "inventory"` · Tab id: `categories`

## Scope

Touch-first redesign of **Inventory & Stock → Categories** in `apps/desktop` to match Menu Items / Pricing structure and the Screen 02.6 reference (without inventing unsupported KPIs, View on POS, or Excel actions).

**Changed (this tab only):**

- New building blocks under [`apps/desktop/src/features/inventory/categories/`](../../apps/desktop/src/features/inventory/categories/)
- [`CategoriesPanel`](../../apps/desktop/src/features/inventory/panels.tsx) re-exported from that folder
- Desktop `inventoryApi.assignedCategoryModels` wired to existing `GET …/assigned-models`
- Category row types aligned with shared/API fields (`created_at`, `image_key`, `is_active`, …)

**Not changed:** Brands, other Inventory tabs, shell/sidebar/tabs/status bar, historical sales, production deploy.

## Component map

| Component | Path |
|---|---|
| `CategoryPageHeader` | `categories/CategoryPageHeader.tsx` |
| `CategoryToolbar` | `categories/CategoryToolbar.tsx` |
| `CategoryFilterDrawer` | `categories/CategoryFilterDrawer.tsx` (descriptors; UI via shared FilterDrawer) |
| `CategoryDataTable` | `categories/CategoryDataTable.tsx` |
| `CategoryRow*` | `categories/CategoryRow.tsx` |
| `CategoryImage` | `categories/CategoryImage.tsx` |
| `CategoryStatusBadge` | `categories/CategoryStatusBadge.tsx` |
| `CategoryActionsMenu` | `categories/CategoryActionsMenu.tsx` |
| `CategoryFormModal` | `categories/CategoryFormModal.tsx` |
| `CategoryImageUploader` | `categories/CategoryImageUploader.tsx` (preview only) |
| `CategoryItemAssignment` | `categories/CategoryItemAssignment.tsx` |
| `CategoryDeleteDialog` | `categories/CategoryDeleteDialog.tsx` |
| Panel | `categories/CategoriesPanel.tsx` |

No duplicate DataTable, FilterDrawer, or RowActionsMenu.

## Behaviour

| Rule | Result |
|---|---|
| Layout | Header + DataTable search/filters + pagination; **no** KPI cards, branch selector, or View on POS |
| Import/Export | Omitted — no dedicated category Excel API (catalogue workbook does not create categories) |
| Profile | Verified Business Pro snapshot required (`useCapabilities().available`); unknown/unavailable → empty fail-closed list |
| Fields | Name, code, description, active; image preview when `image_key` present |
| Delete | `assigned-models` first; reassign via `move-and-delete` when models exist; never cascade-deletes products/sales |
| Sync | Existing `requestCatalogueSync()` after writes; same `/api/v1/categories*` contracts as Business Pro |
| Offline | Category writes remain online-gated (existing catalogue admin rule) |

## Profile coverage

| Profile | Copy / labels |
|---|---|
| restaurant / cafe / quick_service | “Menu Items” column; FnB subtitle |
| pharmacy | “Medicine categories” title |
| grocery / electronics / fashion / laundry / wholesale | “Products” column; generic product subtitle |

Tenant category list is already business-scoped; the UI does not offer a business-type selector or mix other profiles’ guidance.

## Screenshots

![Categories screen reference](./assets/categories-screen-reference.jpg)

Reference includes KPI cards and Import/Export; this implementation follows the written brief and omits those where APIs/UX do not support them. Live POS screenshots were not re-captured in this pass.

## Test evidence

| Check | Result |
|---|---|
| Desktop Vitest (`categories`, `parityApi`, `tabs`, `menuItems`) | **28 passed** |
| `pnpm exec tsc -p tsconfig.json --noEmit` (`apps/desktop`) | **Passed** |
| Business Pro Vitest (`categoryDelete`, `CategoriesMoveModal`) | **3 passed** |
| `pnpm exec tsc -p tsconfig.json --noEmit` (`apps/web`) | **Passed** |
| API pytest (`test_category_move.py`) | **6 passed** |
| Production deploy | Not performed |

### Commands

```bash
cd apps/desktop
pnpm exec vitest run src/features/inventory/categories/categories.test.tsx src/features/inventory/parityApi.test.ts src/features/inventory/tabs.test.ts src/features/inventory/menuItems/menuItems.test.tsx
pnpm exec tsc -p tsconfig.json --noEmit

cd apps/web
pnpm exec vitest run src/features/inventory/categoryDelete.test.ts src/features/inventory/CategoriesMoveModal.test.tsx
pnpm exec tsc -p tsconfig.json --noEmit

cd apps/api
.venv\Scripts\python.exe -m pytest tests/test_category_move.py -q
```

## Limitations

- Tenant category **image upload** is not on `/api/v1/categories`; uploader is display-only.
- API exposes `created_at` (not `updated_at`); table column labeled **Created**.
- Bulk row selection from the mock was not required by the brief and is omitted.
- KPI cards / View on POS / Import Excel / Export Excel omitted per brief and API capability.
