# Inventory Replenishment Redesign (Screen 02.13)

Status: **PASSED WITH LIMITATIONS**

Surface: Desktop POS (`apps/desktop`) — Inventory → Replenishment tab only.

## Scope

Redesign Replenishment to Menu Items / Brands DataTable patterns while reusing the canonical Business Pro replenishment APIs. Suggestions do **not** move stock; accept creates draft POs / transfer requests.

## Component paths

| Component | Path |
|---|---|
| Panel | `apps/desktop/src/features/inventory/replenishment/ReplenishmentPanel.tsx` |
| Header / toolbar | `ReplenishmentPageHeader.tsx`, `ReplenishmentToolbar.tsx` |
| Filters | `ReplenishmentFilterDrawer.tsx` |
| Table / cells / badge / menu | `ReplenishmentDataTable.tsx`, `ReplenishmentItemCell.tsx`, `StockQuantityCell.tsx`, `ReorderLevelCell.tsx`, `SuggestedQuantityCell.tsx`, `ReplenishmentStatusBadge.tsx`, `ReplenishmentActionsMenu.tsx` |
| Settings / create / review / details | `ReplenishmentSettingsModal.tsx`, `CreateReplenishmentModal.tsx`, `ReplenishmentReviewPanel.tsx`, `ReplenishmentItemSelector.tsx`, `ReplenishmentDetailsDrawer.tsx` |
| Metrics | `replenishmentMetrics.ts` |
| Re-export | `panels.tsx` → `export { ReplenishmentPanel } from "./replenishment"` |

## API reuse

| Action | Endpoint |
|---|---|
| Latest run | `GET /api/v1/replenishment/runs/latest` |
| Calculate | `POST /api/v1/replenishment/runs` |
| Accept | `POST …/runs/{id}/accept` → draft POs + transfers |
| Dismiss | `POST …/suggestions/{id}/dismiss` |
| Events | `GET/POST/DELETE /api/v1/replenishment/events` |
| Supplier terms | `GET /suppliers`, `PUT …/terms` |

Desktop types aligned to shared `ReplenishmentRun` / `ReplenishmentAcceptResult`.

## Calculations

Suggested quantities come only from the server run. UI “Need” column = `ceil(forecast_units + safety_stock)` from the suggestion payload (not an invented min-stock field — `min_reorder_level` is not on `SuggestionOut`).

## Status mapping

| API | UI badge |
|---|---|
| `PENDING` | Suggested (or Low stock when `on_hand <= 0`) |
| `ACCEPTED` | Accepted |
| `DISMISSED` | Dismissed |

## Profile awareness

- Pharmacy tab omitted; panel fails closed when capabilities unavailable.
- F&B copy uses “ingredient” language.
- No business-type selector; no Excel.

## Synchronization

Online-gated writes; `requestCatalogueSync()` after accept/recalculate. Optional handoff to Purchase orders tab after draft POs. No second replenishment DB.

## Test evidence

| Check | Result |
|---|---|
| Desktop `replenishment.test.tsx` | **3 passed** |
| `pnpm exec tsc -p tsconfig.json --noEmit` (desktop) | **Passed** (exit 0) |

```bash
cd apps/desktop && pnpm exec vitest run src/features/inventory/replenishment/replenishment.test.tsx --reporter=dot
cd apps/desktop && pnpm exec tsc -p tsconfig.json --noEmit
```

## Limitations

- No product image URL on suggestion DTO — placeholder icon  
- No `min_reorder_level` / last-sold columns on API — Need uses forecast+safety; last sold omitted  
- Reserved quantity not on suggestion DTO — on-order shown instead  
- Settings = seasonal events + supplier terms (not per-product min/max editors)  
- Accept creates drafts only; receiving is a separate workflow  
- Other Inventory tabs unchanged; no production deploy  
