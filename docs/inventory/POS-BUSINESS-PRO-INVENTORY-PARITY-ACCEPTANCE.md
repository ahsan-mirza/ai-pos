# POS Inventory — Business Pro parity acceptance

Date: 08 December 2026.

Living matrix for Inventory & Stock on the Windows POS (`apps/desktop`) versus Business Pro (`apps/web`). Nothing here is a production deploy checklist.

## Status legend

| Status | Meaning |
| --- | --- |
| Complete | Applicable workflows work on POS through existing Business Pro APIs |
| Incomplete | Tab/UI exists but key actions are missing or read-only |
| Missing | No POS surface for an applicable workflow |
| N/A | Not applicable for that business profile / capability |
| Blocked | Depends on a missing offline contract, blob path, or product decision |

## Page × profile matrix

| Page | Grocery | Electronics | Fashion | Restaurant / Cafe / QSR | Laundry | Pharmacy |
| --- | --- | --- | --- | --- | --- | --- |
| Ingredient stock / Stock | Complete | Complete | Complete | Complete (ingredient + menu availability) | Complete | Complete |
| Menu items / Products | Complete* | Complete* | Complete* | Complete* | Complete* | Complete* |
| Pricing | Complete* | Complete* | Complete* | Complete* | Complete* | Complete* |
| Price lists | Complete | Complete | Complete | Complete | Complete | Complete |
| Price changes | Complete | Complete | Complete | Complete | Complete | Complete |
| Categories | Complete | Complete | Complete | Complete | Complete | Complete |
| Brands | Complete | Complete | Complete | Complete | Complete | N/A / Complete |
| Units | Complete | Complete | Complete | Complete | Complete | Complete |
| Replenishment | Complete | Complete | Complete | Complete | Complete | N/A (gated) |
| Stock counts | Complete | Complete | Complete | Complete | Complete | Complete |
| Purchase orders | Complete* | Complete* | Complete* | Complete* | Complete* | Complete* |
| Transfers | Complete* | Complete* (serial ship) | Complete* | Complete* | Complete* | Complete* |
| Recipes | N/A | N/A | N/A | Complete | N/A | N/A |

\* Online writes; product browse may use SQLite `cached_products` offline. Laundry uses the retail selling tab set; dedicated chemical/machine inventory is **N/A** (no inventing APIs).

### Out of POS scope (N/A unless later requested)

Markdowns, Size & colour matrix page, Meals, Floor plan, Kitchen agent, Recipe usage report. Fashion variant matrix remains on the product form / models path already present on POS.

## API map (authoritative server)

| Area | Methods |
| --- | --- |
| Price lists | `GET/POST /api/v1/price-lists`, `GET/PUT/DELETE /api/v1/price-lists/{id}`, `PUT .../items`, `POST .../import`, `GET .../export.csv` |
| Price changes | `GET/POST /api/v1/price-lists/changes`, `POST .../{id}/cancel`, `POST .../{id}/apply` |
| Recipes | `GET /api/v1/recipes`, `POST .../{productId}/preview`, `PUT/DELETE .../{productId}` |
| Units | `GET/POST /api/v1/units`, `PATCH/DELETE /api/v1/units/{id}` |
| Categories | `GET/POST/PATCH/DELETE /api/v1/categories`, sub-category create/patch/delete |
| Pricing matrix | `GET /api/v1/pricing/matrix`, `PUT /api/v1/pricing/products/{id}` |
| Transfers | `POST .../ship` with optional `serial_lines` |

Client: `apps/desktop/src/features/inventory/api.ts` → `retailCall`.

## Permissions

| Permission | Surfaces |
| --- | --- |
| `PortalAccess` / inventory view | Open Inventory & Stock |
| `PortalInventoryManage` | Products, taxonomy (catalog admin when `store_id` null), units, PO/transfers create |
| `PortalPricingManage` | Pricing, price lists, price changes |
| `InventoryAdjustStock` | Adjustments, start/approve counts |
| `ReplenishmentManage` | Replenishment tab |
| `Capability.Recipes` | Recipes tab |
| `Capability.SerialTracking` | Serial ship on transfers |
| `Capability.WholesalePricing` | Pricing matrix path |

Backend 403 remains authoritative; UI only hides unavailable actions.

## Sync and offline

- PostgreSQL is authoritative; SQLite is the durable local operational store.
- Product list offline browse: `cached_products` (pharmacy path hardened to match grocery).
- Mutations require online unless an existing offline queue already covers that write.
- Independent upload/download cursors unchanged; never mark sync complete without server acknowledgment.
- Historical sale prices are never rewritten by price-list or price-change apply.

## Test log

| Suite | Result | Notes |
| --- | --- | --- |
| Desktop Vitest inventory | PASSED | 12 files / 50 tests including `parityApi.test.ts` |
| API pytest (disposable tenant) | Not re-run here | Local API venv missing `phonenumbers`; existing `test_price_lists.py`, `test_units.py`, `test_recipes.py` remain the server contract for POS clients |
| `tsc` desktop | PASSED | After SubCategoryRow return-type fix in product form |

## Remaining limitations

- Price-change shelf-label PDF: Blocked on POS; apply/cancel and schedule ship. Labels remain a Business Pro print path.
- Product photo drag-drop into the register window remains limited (prior acceptance).
- Customer-group admin on price lists is deferred; global/store-scoped lists and product assignment are the POS parity bar.
- Dedicated laundry chemical/machine inventory remains N/A (no inventing APIs).

## Implementation notes (08-12-2026)

- New panels: `priceListsPanel.tsx`, `priceChangesPanel.tsx`, `recipesPanel.tsx`; shared `resource.ts`.
- `inventoryApi` extended for price-list CRUD/items/CSV, price-change apply/cancel, recipe preview/save/delete, unit delete, subcategory patch/delete, transfer `serial_lines`.
- Units activate/deactivate/delete; categories expand for subcategory admin; pricing uses `updatePrice`; FnB stock toggles ingredient vs menu availability; pharmacy product browse shares offline cache fallback.

## Change log

| Date | Change |
| --- | --- |
| 08-12-2026 | Skeleton matrix created; Phases 0–7 implemented on POS; matrix cells moved to Complete where applicable |
