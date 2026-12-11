# Inventory Recipes Redesign (Screen 02.10)

Status: **PASSED WITH LIMITATIONS**

Route: register `view === "inventory"` · Tab id: `recipes`

## Scope

Touch-first redesign of **Inventory & Stock → Recipes** in `apps/desktop` to match Menu Items / Categories / Modifiers structure and the Screen 02.10 reference, with Business Pro (`apps/web` Recipes page + `/api/v1/recipes*`) as the functional source of truth.

**Changed (this tab only):**

- New building blocks under [`apps/desktop/src/features/inventory/recipes/`](../../apps/desktop/src/features/inventory/recipes/)
- Legacy [`recipesPanel.tsx`](../../apps/desktop/src/features/inventory/recipesPanel.tsx) replaced; [`RecipesPanel`](../../apps/desktop/src/features/inventory/panels.tsx) re-exported from the folder
- `RecipeDetail` aligned with shared `Recipe` (batch/unit cost, estimated flag, `updated_at`)
- Typed `previewRecipe` / `saveRecipe` bodies as `RecipeInput`

**Not changed:** Other Inventory tabs, shell/sidebar/status bar, historical sales, stock ledger, production deploy.

## Component map

| Component | Path |
|---|---|
| `RecipesPageHeader` | `recipes/RecipesPageHeader.tsx` |
| `RecipesToolbar` | `recipes/RecipesToolbar.tsx` |
| `RecipeFilterDrawer` | `recipes/RecipeFilterDrawer.tsx` (descriptors; UI via shared FilterDrawer) |
| `RecipesDataTable` | `recipes/RecipesDataTable.tsx` |
| `RecipeRow*` | `recipes/RecipeRow.tsx` |
| `RecipeStatusBadge` | `recipes/RecipeStatusBadge.tsx` (available; not shown — API has no status) |
| `RecipeActionsMenu` | `recipes/RecipeActionsMenu.tsx` |
| `RecipeFormModal` | `recipes/RecipeFormModal.tsx` |
| `RecipeIngredientEditor` | `recipes/RecipeIngredientEditor.tsx` |
| `IngredientSelector` | `recipes/IngredientSelector.tsx` |
| `RecipeQuantityControl` | `recipes/RecipeQuantityControl.tsx` |
| `RecipeYieldEditor` | `recipes/RecipeYieldEditor.tsx` |
| `RecipeCostSummary` | `recipes/RecipeCostSummary.tsx` |
| `RecipeMenuItemAssignment` | `recipes/RecipeMenuItemAssignment.tsx` |
| `RecipeDeleteDialog` | `recipes/RecipeDeleteDialog.tsx` |
| Panel | `recipes/RecipesPanel.tsx` |

No duplicate DataTable, FilterDrawer, or RowActionsMenu.

## Behaviour

| Rule | Result |
|---|---|
| Layout | Header + DataTable search/filters + pagination; **no** KPI cards |
| Import/Export | **Omitted** — catalogue workbook never writes recipes |
| Profile | Verified snapshot required; tab only on restaurant/cafe/quick_service with `recipes`; fail-closed when unavailable |
| Assignment | 1:1 recipe ↔ menu item (`product_id`); New Recipe picks an eligible dish |
| Fields | Yield, ingredient lines (qty + unit), kitchen notes; live `POST …/preview` costing |
| Costs | `batch_cost_cents` (food cost), `unit_cost_cents` (cost/serving or per kg); estimated flagged; unavailable shown as unavailable — never invent zero |
| Stock | Preview/save do **not** deduct ingredients; consumption remains checkout-only |
| Status / code / updated by | Not on `RecipeOut` — omitted; **Last updated** uses `updated_at` when present |
| Delete | Confirms; removes recipe only; dish sells from own stock again; never cascade-deletes items/ingredients/history |
| Sync | `requestCatalogueSync()` after writes; same `/api/v1/recipes*` contracts as Business Pro |
| Offline | Writes online-gated (`manage` / `catalogAdmin`) |

## Cost calculation

Authoritative costs come from `POST /api/v1/recipes/{product_id}/preview` and list payloads:

- Line cost from purchase/unit cost + quantity (weight uses gram→kg scaling on the server)
- Batch = sum of line costs for the full yield
- Unit = batch scaled to one portion (or per kg when the dish is sold by weight)
- Margin = `margin_bps` vs sell price before VAT
- `cost_estimated` marks incomplete purchase data

Saving a recipe never changes selling prices, VAT, or completed invoices.

## Profile applicability

| Profile | Recipes tab / UI |
|---|---|
| restaurant / cafe / quick_service | Yes when `recipes` is enabled |
| grocery / electronics / fashion / wholesale / laundry / pharmacy | Tab omitted; panel shows not-applicable if opened |

No business-type selector and no cross-profile field mixing.

## Ownership & synchronization

Canonical records: `recipes` / `@ai-pos/shared-types` `Recipe` + `RecipeInput`. Business Pro `RecipesPage` and POS Recipes share the same APIs. Retail allowlist already includes `/api/v1/recipes`. No separate POS recipe database or stock engine. Historical sale ingredient snapshots are not rewritten.

## Screenshots

![Recipes screen reference](./assets/recipes-screen-reference.jpg)

Reference includes recipe codes, Active/Inactive badges, and “last updated by”; this implementation follows API capability and omits unsupported fields.

## Test evidence

| Check | Result |
|---|---|
| Desktop Vitest (`recipes`, `tabs`, `modifiers`) | **18 passed** |
| `pnpm exec tsc -p tsconfig.json --noEmit` (`apps/desktop`) | **Passed** |
| `pnpm exec tsc -p tsconfig.json --noEmit` (`apps/web`) | **Passed** |
| API pytest (`-k recipe`) | **5 passed** |
| Production deploy | Not performed |

### Commands

```bash
cd apps/desktop
pnpm exec vitest run src/features/inventory/recipes/recipes.test.tsx src/features/inventory/tabs.test.ts src/features/inventory/modifiers/modifiers.test.tsx
pnpm exec tsc -p tsconfig.json --noEmit

cd apps/web
pnpm exec tsc -p tsconfig.json --noEmit

cd apps/api
.venv\Scripts\python.exe -m pytest tests/ -k recipe -q
```

## Limitations

- No recipe Excel import/export (workbook explicitly excludes recipes).
- No recipe code, Active flag, or last-updated actor on the API schema.
- Modifier-option ingredient deltas remain on Business Pro’s modifier recipe section; this tab covers dish recipes only.
- Sync conflict UI states remain those of the existing catalogue sync pipeline.
