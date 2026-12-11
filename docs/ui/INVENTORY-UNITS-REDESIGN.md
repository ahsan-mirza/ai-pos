# Inventory Units Redesign (Screen 02.8)

Status: **PASSED WITH LIMITATIONS**

Route: register `view === "inventory"` · Tab id: `units`

## Scope

Touch-first redesign of **Inventory & Stock → Units** in `apps/desktop` to match Menu Items / Brands / Categories chrome, with Business Pro (`UnitsPage` + `/api/v1/units`) as the functional source of truth.

**Changed (this tab only):**

- New building blocks under [`apps/desktop/src/features/inventory/units/`](../../apps/desktop/src/features/inventory/units/)
- [`UnitsPanel`](../../apps/desktop/src/features/inventory/panels.tsx) re-exported from that folder

**Not changed:** other Inventory tabs, shell, historical sale quantities, production deploy.

## Canonical model (important)

The mock shows Weight/Volume measurement UoM. The product model is **sell packs**:

- Base unit is always **PIECE** (`factor = 1`).
- Custom packs have integer `factor ≥ 2` (pieces per pack).
- Factor is **immutable** after create; update may change name / short_name / `is_active` only.
- Stock and sales count pieces (grams for weighed goods via product flags — not pack UoM).

This redesign renders that pack model in the Menu Items layout. It does **not** invent Weight↔Volume conversions.

## Component map

| Component | Path |
|---|---|
| `UnitsPageHeader` | `units/UnitsPageHeader.tsx` |
| `UnitsToolbar` | `units/UnitsToolbar.tsx` |
| `UnitFilterDrawer` | `units/UnitFilterDrawer.tsx` |
| `UnitsDataTable` | `units/UnitsDataTable.tsx` |
| `UnitRow*` | `units/UnitRow.tsx` |
| `UnitSymbol` | `units/UnitSymbol.tsx` |
| `UnitTypeBadge` | `units/UnitTypeBadge.tsx` (Count / Pack) |
| `UnitStatusBadge` | `units/UnitStatusBadge.tsx` |
| `UnitActionsMenu` | `units/UnitActionsMenu.tsx` |
| `UnitFormModal` | `units/UnitFormModal.tsx` |
| `UnitConversionEditor` | `units/UnitConversionEditor.tsx` |
| `UnitDeleteDialog` | `units/UnitDeleteDialog.tsx` |
| Panel | `units/UnitsPanel.tsx` |

## Behaviour

| Rule | Result |
|---|---|
| Layout | Header + DataTable search/filters + pagination; no KPI cards |
| Import/Export | Omitted — no units Excel API |
| Profile | Fail-closed when capabilities unavailable; pharmacy not-applicable |
| Columns | Unit (+ symbol), code, type (Count/Pack), conversion to PIECE, products, status |
| Create | code, name, short_name, factor ≥ 2 |
| Edit | name, short_name, active; factor locked |
| Delete | Blocked when `products > 0`; server also 409 if sale lines used the code |
| Sync | `requestCatalogueSync()` after writes; same `/api/v1/units*` as Business Pro |

## Profile coverage

| Profile | Units |
|---|---|
| grocery / electronics / fashion / wholesale / laundry / F&B | Applicable (tab present) |
| pharmacy | Tab omitted + in-panel not-applicable |

## Conversion tests (canonical)

| Case | Result |
|---|---|
| PIECE | `1 pc (Base)` |
| Pack factor 24 | `24 pc` |
| Factor `< 2` on create | Client validation error |
| Edit factor | Not allowed (locked in UI; API ignores) |
| Historical sales | Untouched — rename/deactivate only |

## Screenshots

![Units screen reference](./assets/units-screen-reference.jpg)

Reference shows Weight/Volume symbols and Excel; live implementation follows the pack API.

## Test evidence

| Check | Result |
|---|---|
| Desktop Vitest (`units`) | **5 passed** |
| Desktop Vitest (`units` + brands + categories + tabs) | **23 passed** |
| `pnpm exec tsc -p tsconfig.json --noEmit` (`apps/desktop`) | **Passed** |
| `pnpm exec tsc -p tsconfig.json --noEmit` (`apps/web`) | **Passed** |
| API pytest (`test_units.py`) | **4 passed** |
| Production deploy | Not performed |

### Commands

```bash
cd apps/desktop
pnpm exec vitest run src/features/inventory/units/units.test.tsx src/features/inventory/brands/brands.test.tsx src/features/inventory/categories/categories.test.tsx src/features/inventory/tabs.test.ts
pnpm exec tsc -p tsconfig.json --noEmit

cd apps/web
pnpm exec tsc -p tsconfig.json --noEmit

cd apps/api
.venv\Scripts\python.exe -m pytest tests/test_units.py -q
```

## Limitations

- No Weight/Volume measurement types or conversion graphs on `/api/v1/units`.
- No `updated_at` / actor on `UnitOut` — last-updated column omitted.
- No units Import/Export Excel.
- No move-and-reassign delete workflow — dependency block + deactivate guidance only.
