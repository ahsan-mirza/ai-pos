# Inventory Pricing Redesign (Screen 02.3)

Status: **PASSED WITH LIMITATIONS**

Route: register `view === "inventory"` · Tab id: `pricing`

## Scope

Touch-first redesign of **Inventory & Stock → Pricing** in `apps/desktop` to match Screen 02.3 and Business Pro pricing APIs.

**Changed (this tab only):**

- New building blocks under [`apps/desktop/src/features/inventory/pricing/`](../../apps/desktop/src/features/inventory/pricing/)
- [`PricingPanel`](../../apps/desktop/src/features/inventory/panels.tsx) composed from those blocks
- `inventoryApi.pricing` / `bulkUpdatePrices` aligned with shared `PricingMatrix` / `BulkPriceUpdate`
- Inventory tab handoff listener so “Price history” can open the Price changes tab without editing that tab’s UI

**Not changed:** Menu Items, Price Lists, Price Changes panel implementations, historical invoices/sales, production deploy.

## Component map

| Component | Path | Notes |
|---|---|---|
| `PricingPageHeader` | `pricing/PricingPageHeader.tsx` | Title, branch, View on POS |
| `PricingMetricCard` | `pricing/PricingMetricCard.tsx` | KPI card |
| `PricingToolbar` | `pricing/PricingToolbar.tsx` | Refresh, bulk, workbook, Update Price |
| `PricingFilterDrawer` | `pricing/PricingFilterDrawer.tsx` | Shared FilterDrawer descriptors |
| `PricingTable` | `pricing/PricingTable.tsx` | Shared `DataTable` + selection |
| `PricingRow*` | `pricing/PricingRow.tsx` | Thumb, category, portions, status |
| `PriceDisplay` | `pricing/PriceDisplay.tsx` | Currency-aware money |
| `MarginIndicator` | `pricing/MarginIndicator.tsx` | Margin % only with cost |
| `PortionPriceList` | `pricing/PortionPriceList.tsx` | Read-only portion prices |
| `PriceEditorModal` | `pricing/PriceEditorModal.tsx` | Retail + portion edit |
| `BulkPriceUpdateModal` | `pricing/BulkPriceUpdateModal.tsx` | % via bulk API; fixed via per-row PUT |
| `PriceChangePreview` | `pricing/PriceChangePreview.tsx` | Before/after preview |
| `PricingImportExport` | `pricing/PricingImportExport.tsx` | Catalogue workbook |
| `PricingActionsMenu` | `pricing/PricingActionsMenu.tsx` | Shared `RowActionsMenu` |

No duplicate DataTable, FilterDrawer, RowActionsMenu, or workbook wizard.

## Behaviour

| Rule | Result |
|---|---|
| KPIs | From full matrix load + full price-change list (not the visible page). 30d up/down show **—** if changes cannot load |
| Cost / margin | Shown only when `canAdjust` or `manage`; values only when `unit_cost_cents` is present |
| SKU | Hidden for restaurant/cafe (`isMenuSkuHidden`) |
| Portions | Displayed under the same product; edited in `PriceEditorModal` via price-options API |
| Single edit | `PUT /api/v1/pricing/products/{id}` (fallback `PATCH` product) |
| Bulk % | `PUT /api/v1/pricing/bulk` with `adjust_percent` on selected IDs |
| Bulk fixed | Preview then authorized per-product `updatePrice` (bulk API has no fixed delta) |
| Excel | Catalogue workbook (product + portion prices) — no separate matrix Excel exists |
| Sync | `requestCatalogueSync()` after saves; offline edits remain blocked |
| History | Actions menu → Price changes tab via handoff |

## Ownership

| Concern | Owner |
|---|---|
| Retail / tier matrix API | Canonical `/api/v1/pricing/*` (shared with Business Pro) |
| Portion prices | `/api/v1/menu/products/{id}/price-options` |
| Scheduled changes | Existing Price changes tab / `/api/v1/price-lists/changes` |
| Catalogue Excel | `/api/v1/catalogue/workbook/*` |

## Test evidence

| Check | Result |
|---|---|
| Desktop Vitest (pricing + parity + tabs + menuItems) | **32+ passed** |
| `pnpm exec tsc -p tsconfig.json --noEmit` (`apps/desktop`) | **Passed** |
| Business Pro Vitest (portion pricing fields) | **15 passed** |
| `pnpm exec tsc -p tsconfig.json --noEmit` (`apps/web`) | **Passed** |
| API pytest (`test_pricing.py`, `test_price_lists.py`) | **28 passed** |
| Rust `cargo test … menu` | **2 passed** |
| Production deploy | Not performed |

### Commands

```bash
cd apps/desktop
pnpm exec vitest run src/features/inventory/pricing/pricing.test.tsx src/features/inventory/parityApi.test.ts src/features/inventory/tabs.test.ts src/features/inventory/menuItems/menuItems.test.tsx --reporter=dot
pnpm exec tsc -p tsconfig.json --noEmit

cd apps/web
pnpm exec vitest run src/features/inventory/portionPricing.test.ts src/features/inventory/PricingPortionsFields.test.tsx --reporter=dot
pnpm exec tsc -p tsconfig.json --noEmit

cd apps/api
pnpm test -- tests/test_pricing.py tests/test_price_lists.py -q --tb=line

cargo test --manifest-path apps/desktop/src-tauri/Cargo.toml menu
```

## Explicit omissions

- Redesigning Menu Items, Price Lists, or Price Changes UIs
- Inventing matrix Excel or 30d KPIs without applied change data
- Wholesale volume-break editor (Business Pro–only depth; bulk %/set retail covered)
- Production deploy
