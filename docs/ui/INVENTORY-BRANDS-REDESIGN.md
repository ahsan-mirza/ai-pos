# Inventory Brands Redesign (Screen 02.7)

Status: **PASSED WITH LIMITATIONS**

Route: register `view === "inventory"` · Tab id: `brands`

## Scope

Touch-first redesign of **Inventory & Stock → Brands** in `apps/desktop` to match Menu Items / Categories structure and the Screen 02.7 reference, with Business Pro (`apps/web` Brands page + `/api/v1/brands*`) as the functional source of truth.

**Changed (this tab only):**

- New building blocks under [`apps/desktop/src/features/inventory/brands/`](../../apps/desktop/src/features/inventory/brands/)
- [`BrandsPanel`](../../apps/desktop/src/features/inventory/panels.tsx) re-exported from that folder (legacy `NamedPanel` / `CatalogRecordDrawer` removed)
- `BrandRow` typed with `model_count` / `created_at` from the canonical brand API

**Not changed:** Categories, other Inventory tabs, shell/sidebar/tabs/status bar, historical sales, production deploy.

## Component map

| Component | Path |
|---|---|
| `BrandsPageHeader` | `brands/BrandsPageHeader.tsx` |
| `BrandsToolbar` | `brands/BrandsToolbar.tsx` |
| `BrandFilterDrawer` | `brands/BrandFilterDrawer.tsx` (descriptors; UI via shared FilterDrawer) |
| `BrandsDataTable` | `brands/BrandsDataTable.tsx` |
| `BrandRow*` | `brands/BrandRow.tsx` |
| `BrandLogo` | `brands/BrandLogo.tsx` |
| `BrandStatusBadge` | `brands/BrandStatusBadge.tsx` (available; not shown — API has no status) |
| `BrandActionsMenu` | `brands/BrandActionsMenu.tsx` |
| `BrandFormModal` | `brands/BrandFormModal.tsx` |
| `BrandLogoUploader` | `brands/BrandLogoUploader.tsx` (initials only) |
| `BrandItemAssignment` | `brands/BrandItemAssignment.tsx` |
| `BrandDeleteDialog` | `brands/BrandDeleteDialog.tsx` |
| Panel | `brands/BrandsPanel.tsx` |

No duplicate DataTable, FilterDrawer, or RowActionsMenu.

## Behaviour

| Rule | Result |
|---|---|
| Layout | Header + DataTable search/filters + pagination; **no** KPI cards |
| Import/Export | Omitted — no dedicated brand Excel API |
| Profile | Verified snapshot required; pharmacy N/A (tab already omitted + in-panel message); fail-closed when unavailable |
| Fields | Name, code, description; logo initials placeholder (no brand image API) |
| Status / last updated by | Not on `BrandOut` / ORM — **Created** uses `created_at` when present; no Active toggle invented |
| Items | `product_count`; model counts shown for electronics/fashion |
| Delete | Blocked when products/models remain (counts from API); explains dependencies — **no** brand move-and-delete API |
| Sync | Existing `requestCatalogueSync()` after writes; same `/api/v1/brands*` contracts as Business Pro |
| Offline | Brand writes remain online-gated (`catalogAdmin`) |

## Profile applicability

| Profile | Brands tab / UI |
|---|---|
| electronics_wholesale | Yes — manufacturers + model counts |
| retail_fashion | Yes — labels + model counts |
| grocery / wholesale_retail / laundry | Yes — product brands |
| restaurant / cafe / quick_service | Yes — packaged/ingredient brands copy (tab already in food set) |
| pharmacy | Tab omitted in navigation; panel shows not-applicable if opened |

No business-type selector and no cross-profile field mixing.

## Ownership & synchronization

Canonical records: `brands` / `@ai-pos/shared-types` `Brand` + `BrandWrite`. Business Pro `BrandsPage` and POS Brands share the same APIs. Catalogue sync unchanged. No separate POS brand database. Dependency delete remains server 409 (`brand_in_use`) after models/products are cleared.

## Screenshots

![Brands screen reference](./assets/brands-screen-reference.jpg)

Reference includes Import/Export, status badges, and “last updated by”; this implementation follows API capability and omits unsupported fields.

## Test evidence

| Check | Result |
|---|---|
| Desktop Vitest (`brands`, `categories`, `tabs`, `parityApi`) | **24 passed** |
| `pnpm exec tsc -p tsconfig.json --noEmit` (`apps/desktop`) | **Passed** |
| Business Pro Vitest (related inventory) | categoryDelete suite still green; no dedicated Brands Vitest file |
| `pnpm exec tsc -p tsconfig.json --noEmit` (`apps/web`) | **Passed** |
| API pytest (`-k brand`) | **15 passed** |
| Production deploy | Not performed |

### Commands

```bash
cd apps/desktop
pnpm exec vitest run src/features/inventory/brands/brands.test.tsx src/features/inventory/categories/categories.test.tsx src/features/inventory/tabs.test.ts src/features/inventory/parityApi.test.ts
pnpm exec tsc -p tsconfig.json --noEmit

cd apps/web
pnpm exec tsc -p tsconfig.json --noEmit

cd apps/api
.venv\Scripts\python.exe -m pytest tests/ -k brand -q
```

## Limitations

- No brand logo upload endpoint — initials only.
- No `is_active` / updated-by on brands — status column and Active form control omitted.
- No brand move-and-delete — blocked delete shows dependency counts and guidance.
- Import/Export Excel omitted (not supported for brands).
