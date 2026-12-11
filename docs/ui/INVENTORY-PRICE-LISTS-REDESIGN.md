# Inventory Price Lists Redesign (Screen 02.4)

Status: **PASSED WITH LIMITATIONS**

Route: register `view === "inventory"` · Tab id: `price-lists`

## Scope

Touch-first redesign of **Inventory & Stock → Price Lists** in `apps/desktop` to match Screen 02.4 and Business Pro price-list APIs.

**Changed (this tab only):**

- New building blocks under [`apps/desktop/src/features/inventory/priceLists/`](../../apps/desktop/src/features/inventory/priceLists/)
- [`PriceListsPanel`](../../apps/desktop/src/features/inventory/priceListsPanel.tsx) composed from those blocks
- `inventoryApi` groups/customers helpers + aligned `PriceListRow` typing

**Not changed:** Pricing, Price Changes, Menu Items, or other Inventory tab UIs; checkout price resolver; historical invoices/sales; production deploy.

## Component map

| Component | Path | Notes |
|---|---|---|
| `PriceListsPageHeader` | `priceLists/PriceListsPageHeader.tsx` | Title, branch, View on POS |
| `PriceListMetricCard` | `priceLists/PriceListMetricCard.tsx` | KPI card |
| `priceListMetrics` | `priceLists/priceListMetrics.ts` | KPI + filter helpers |
| `PriceListToolbar` | `priceLists/PriceListToolbar.tsx` | Refresh, Groups, Import/Export, New |
| `PriceListFilterDrawer` | `priceLists/PriceListFilterDrawer.tsx` | Shared FilterDrawer descriptors |
| `PriceListsDataTable` | `priceLists/PriceListsDataTable.tsx` | Shared `DataTable` + selection |
| `PriceListRow*` | `priceLists/PriceListRow.tsx` | Name, type, validity, eligibility |
| `PriceListStatusBadge` | `priceLists/PriceListStatusBadge.tsx` | active / scheduled / expired / off |
| `PriceListActionsMenu` | `priceLists/PriceListActionsMenu.tsx` | Shared `RowActionsMenu` |
| `PriceListFormModal` | `priceLists/PriceListFormModal.tsx` | Create/edit full scopes |
| `PriceListGroupModal` | `priceLists/PriceListGroupModal.tsx` | Compact group create/edit |
| `PriceListProductSelector` | `priceLists/PriceListProductSelector.tsx` | Searchable product add |
| `PriceListItemEditor` | `priceLists/PriceListItemEditor.tsx` | Fixed or % lines + min qty |
| `PriceListPreview` | `priceLists/PriceListPreview.tsx` | Before/after price |
| `PriceListImportExport` | `priceLists/PriceListImportExport.tsx` | Per-list CSV (Excel-friendly) |

No duplicate DataTable, FilterDrawer, RowActionsMenu, or modal infrastructure.

## Design → canonical field mapping

| Design | Canonical |
|---|---|
| Name | `name` |
| Type | `scope` via `PRICE_LIST_SCOPE_LABELS` (not a free-form “Promotion” type) |
| Code | **Not in API** — column omitted |
| Validity / “Every Sat–Sun” | `valid_from` / `valid_to` only — no recurring schedule |
| Customers / Group | `scope_name` / “All customers” for `global` |
| Items | `items` + `PUT …/items` |
| Status | Server `active` \| `scheduled` \| `expired` \| `off` |
| Availability | `is_active` |
| Import/Export Excel | Per-list **CSV** endpoints (same as Business Pro) |

Portions are not assigned on price-list lines (`product_id` only). Restaurant/cafe hides SKU and min-qty emphasis; portion prices remain on the menu product.

## Behaviour

| Rule | Result |
|---|---|
| KPIs | From full `GET /api/v1/price-lists` (Inactive = `off` + `expired`) |
| Create/edit | Name, scope + target, validity, priority, active |
| Duplicate | New POST + copy lines; never clones UUID |
| Items | Fixed `price_cents` **or** `discount_bps`; optional `min_qty` |
| CSV | Select one list → Import/Export; template + skipped-row preview |
| Sync | `requestCatalogueSync()` after saves; manage actions require online |
| Resolver | Unchanged — lowest valid list price still wins at checkout |

## Ownership

| Concern | Owner |
|---|---|
| List definitions & lines | Canonical `/api/v1/price-lists/*` (shared with Business Pro) |
| Customer groups | `/api/v1/price-lists/groups` |
| Checkout resolution | Existing price resolver (not modified) |
| Offline cache | Existing retail/catalogue sync allowlist |

## Limitations

- No list `code`, recurring weekday schedules, or portion/variant rows on lists
- Toolbar “Excel” labels download/upload CSV
- Offline management stays blocked; resolution uses cached catalogue data only
- No fabricated Pending Sync states beyond existing shell sync indicators

## Test evidence

| Check | Result |
|---|---|
| Desktop Vitest (priceLists + parity) | **13 passed** |
| `pnpm exec tsc -p tsconfig.json --noEmit` (`apps/desktop`) | **Passed** |
| API `pnpm test -- tests/test_price_lists.py` | **5 passed** |
| Production deploy | Not performed |

### Commands

```bash
cd apps/desktop
pnpm exec vitest run src/features/inventory/priceLists/priceLists.test.tsx src/features/inventory/parityApi.test.ts
pnpm exec tsc -p tsconfig.json --noEmit

cd ../api
pnpm test -- tests/test_price_lists.py -q --tb=line
```
