# Inventory Menu Items Redesign (Screen 02.2)

Status: **PASSED WITH LIMITATIONS**

Route: register `view === "inventory"` · Tab id: `products` (labeled **Menu items** for FnB profiles)

## Scope

Touch-first redesign of **Inventory & Stock → Menu Items** in `apps/desktop` to match the Screen 02.2 design and Business Pro catalogue patterns.

**Changed (this tab only):**

- New reusable building blocks under [`apps/desktop/src/features/inventory/menuItems/`](../../apps/desktop/src/features/inventory/menuItems/)
- [`ProductsPanel`](../../apps/desktop/src/features/inventory/panels.tsx) composed from those blocks
- Form extractions in [`productForm.tsx`](../../apps/desktop/src/features/inventory/productForm.tsx): `PortionPricingEditor`, `RecipeConfigurationPanel`, `MenuItemPhotoUploader`
- `ProductRow` / offline `localMenuRows` pass through recipe, portion, and image fields when present

**Not changed:** other Inventory tabs (including Ingredient Stock), historical sales/invoice prices, canonical workbook APIs, production deploy.

## Component map

| Component | Path | Notes |
|---|---|---|
| `MenuItemsPageHeader` | `menuItems/MenuItemsPageHeader.tsx` | Title, branch chip/select, View on POS |
| `MenuItemMetricCard` | `menuItems/MenuItemMetricCard.tsx` | KPI card; values from loaded rows only |
| `MenuItemToolbar` | `menuItems/MenuItemToolbar.tsx` | Refresh, import/export, Add |
| `MenuItemFilterDrawer` | `menuItems/MenuItemFilterDrawer.tsx` | Builds shared `@ai-pos/ui` FilterDrawer descriptors |
| `MenuItemTable` | `menuItems/MenuItemTable.tsx` | Shared `DataTable` + pagination |
| `MenuItemRow*` | `menuItems/MenuItemRow.tsx` | Thumb, category badge, portion/recipe marks |
| `MenuItemStatusBadge` | `menuItems/MenuItemStatusBadge.tsx` | Active / Inactive |
| `MenuAvailabilitySwitch` | `menuItems/MenuAvailabilitySwitch.tsx` | Canonical `is_active` with saving/error |
| `MenuItemActionsMenu` | `menuItems/MenuItemActionsMenu.tsx` | Shared `RowActionsMenu` |
| `MenuItemFormModal` | `menuItems/MenuItemFormModal.tsx` | Thin wrap of existing `ProductDrawer` |
| `MenuItemPhotoUploader` | `menuItems/MenuItemPhotoUploader.tsx` | Existing photo gallery / pending uploader |
| `PortionPricingEditor` | `menuItems/PortionPricingEditor.tsx` | Portion names, prices, order, active |
| `RecipeConfigurationPanel` | `menuItems/RecipeConfigurationPanel.tsx` | Sell-without-recipe association |
| `MenuItemImportExport` | `menuItems/MenuItemImportExport.tsx` | Wrap of `CatalogueWorkbookActions` |

No duplicate DataTable, FilterDrawer, RowActionsMenu, or workbook wizard.

## Behaviour

| Rule | Result |
|---|---|
| KPIs | Computed via `menuItemMetrics` from loaded products (`is_active`, `has_recipe`, active `price_options`) — never fabricated |
| Cost column | Shows `unit_cost_cents` when the API provides it; otherwise **—** |
| SKU | Hidden for restaurant/cafe (`isMenuSkuHidden`) in table and form; other profiles keep SKU |
| Filters | Search visible; category / status / recipe / portions / availability in FilterDrawer |
| Availability | PATCH `is_active` through existing `inventoryApi.updateProduct` |
| Portions | Same product; IDs preserved through existing `priceOptionsPayload` |
| Recipes | Association in form; ingredient lines remain on Recipes tab |
| Excel | Same `/api/v1/catalogue/workbook/*` template / export / preview / commit |
| Sync | Unchanged catalogue sync + SQLite offline fallback via `localMenuRows` |
| Profiles | FnB columns (portions/recipe/cost); retail keeps barcode/stock/brand where applicable |

## Screenshots

Design reference used for layout parity (Screen 02.2). Live POS screenshots were not re-captured in this pass; zoom evidence for inventory remains under prior UI-UX docs when available.

## Test evidence

| Check | Result |
|---|---|
| Desktop Vitest (`menuItems` + productPayload + menuEntry + localCatalog + workbook + tabs) | **38 passed** (6 files) |
| `pnpm exec tsc -p tsconfig.json --noEmit` (`apps/desktop`) | **Passed** |
| Business Pro Vitest (menu SKU + portions + PricingPortionsFields) | **18 passed** (3 files) |
| `pnpm exec tsc -p tsconfig.json --noEmit` (`apps/web`) | **Passed** |
| Rust `cargo test … menu` | **2 passed** |
| API pytest (menu / optional SKU / workbook / recipe mode) | **18 passed** |
| Production deploy | Not performed |

### Commands

```bash
cd apps/desktop
pnpm exec vitest run src/features/inventory/menuItems/menuItems.test.tsx src/features/inventory/productPayload.test.ts src/features/inventory/menuEntry.test.ts src/features/inventory/localCatalog.test.ts src/features/inventory/workbook.test.ts src/features/inventory/tabs.test.ts --reporter=dot
pnpm exec tsc -p tsconfig.json --noEmit

cd apps/web
pnpm exec vitest run src/features/inventory/menuSkuForm.test.ts src/features/inventory/portionPricing.test.ts src/features/inventory/PricingPortionsFields.test.tsx --reporter=dot
pnpm exec tsc -p tsconfig.json --noEmit

cd apps/api
pnpm test -- tests/test_menu.py tests/test_optional_menu_sku.py tests/test_catalogue_workbook.py tests/test_menu_recipe_mode.py -q --tb=line

cargo test --manifest-path apps/desktop/src-tauri/Cargo.toml menu
```

## Explicit omissions

- Redesigning Ingredient Stock, Recipes, Categories, or other Inventory tabs
- Inventing cost KPI/row values when the list API omits cost
- Separate POS product database or duplicate catalogue records
- Changing completed sales or historical invoice prices
- Production deploy
