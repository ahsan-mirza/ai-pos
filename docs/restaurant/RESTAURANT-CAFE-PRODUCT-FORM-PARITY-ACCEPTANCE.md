# Restaurant / Cafe product form parity and SKU removal

Date: 08-12-2026

Overall: **PASSED WITH LIMITATIONS**

SKU is removed from Restaurant and Cafe create/edit forms in Business Pro and POS. Both apps use one shared form schema from `@ai-pos/shared-types`. Other business profiles keep SKU required. No production deploy.

## Root change

| Layer | Change |
| --- | --- |
| Shared | [`packages/shared-types/src/productForm.ts`](../../packages/shared-types/src/productForm.ts) — `isMenuSkuHidden`, section config, validation, create/update payloads |
| POS | [`apps/desktop/.../productPayload.ts`](../../apps/desktop/src/features/inventory/productPayload.ts) re-exports shared module; [`productForm.tsx`](../../apps/desktop/src/features/inventory/productForm.tsx) hides SKU when restaurant/cafe |
| Business Pro | [`ProductFormModal.tsx`](../../apps/web/src/features/inventory/ProductFormModal.tsx) hides SKU UI and sends `sku: null` on menu create |
| API | Unchanged [`sku_policy.py`](../../apps/api/app/services/sku_policy.py) (`MENU_PROFILES = restaurant, cafe`) |

## Shared section inventory

| Section id | Label | Restaurant/Cafe | Other profiles |
| --- | --- | --- | --- |
| `product-section-photos` | Photos | Yes | Yes |
| `product-section-catalog` | Catalog | Yes | Yes |
| `product-section-specs` | Specifications | Yes | Yes |
| `product-section-product` | Product | Yes | Yes |
| `product-section-pricing` | Pricing & Portions | Yes | No |
| `product-section-recipe` | Recipe | Yes | No |
| `product-section-stock` | Stock | Yes | Yes |

SKU field, SKU prefix, Auto Generate SKU, and “SKU is required” validation appear only when `!isMenuSkuHidden(profile)`.

## Behavior checks

| Check | Result |
| --- | --- |
| Restaurant/Cafe create with no SKU | Client sends `null` / empty; API stores `NULL`; JSON returns `""` |
| Restaurant/Cafe edit | SKU field hidden; `ProductUpdate` does not rewrite SKU; legacy values kept |
| No fake SKUs | `resolvedSku(..., true)` returns `""`; create body uses `skuHidden` → `null` |
| Grocery / QSR / etc. | SKU still required on create |
| Barcode | Still optional with auto-assign rules unchanged |
| Portions / prepared-item toggle | Still present on menu forms |
| Product IDs / price-option IDs | Unchanged |
| Historical invoice snapshots | Unchanged |

## Screenshots

| Capture | Status |
| --- | --- |
| Business Pro Create menu item (no SKU field) | **NOT RUN** this pass — live restaurant tenant UI not opened for evidence |
| Business Pro Edit menu item | **NOT RUN** |
| POS Create menu item | **NOT RUN** — needs rebuilt/installed POS with this source |
| POS Edit menu item | **NOT RUN** |
| Field-order / label comparison web vs desktop | **Code-verified** via shared `productFormSections` + matching section ids in both modals |

Place future evidence under `docs/restaurant/evidence/product-form-parity/`.

## Tests

| Command | Result |
| --- | --- |
| `apps/api`: `pytest tests/test_optional_menu_sku.py -q` | 3 passed |
| `apps/desktop`: `vitest run src/features/inventory/productPayload.test.ts` | 8 passed |
| `apps/web`: `vitest run src/features/inventory/menuSkuForm.test.ts` | 3 passed |
| `packages/shared-types` typecheck | exit 0 |
| `apps/web` typecheck | exit 0 |
| `apps/desktop` typecheck | exit 0 |

## Limitations

- Native Create/Edit screenshots for both apps were not captured in this pass.
- Quick Service still requires SKU (same as API `MENU_PROFILES`).
- Installed AxizPOS 0.1.5 till must be rebuilt to pick up the POS form changes.
- Bidirectional sync of a newly created no-SKU dish was covered by existing API sync test `test_selling_a_menu_item_without_a_sku_syncs`; live till flush was not re-run here.

## Explicit notes

- SKU removal applies **only** to Restaurant and Cafe.
- Do **not** deploy these changes to production from this acceptance alone.
