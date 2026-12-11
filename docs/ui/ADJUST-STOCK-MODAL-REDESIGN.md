# Adjust Stock Modal Redesign

Status: **PASSED WITH LIMITATIONS**

Modal: Inventory → Ingredient/Stock → **Adjust Stock** (`apps/desktop`)

## Scope

Matured Adjust Stock UI to match the generated design. Still posts through canonical `POST /api/v1/inventory/adjust` (`inventory.manual_adjust` → `move_stock`).

**Not changed:** stock ledger rules, permissions, historical movements, other Inventory tabs, production deploy.

## Component map

| Component | Path |
|---|---|
| `StockAdjustmentModal` | `ingredientStock/StockAdjustmentModal.tsx` (orchestrator) |
| `StockAdjustmentModalShell` | `ingredientStock/adjustment/StockAdjustmentModalShell.tsx` |
| `StockAdjustmentHeader` | `ingredientStock/adjustment/StockAdjustmentHeader.tsx` |
| `IngredientSummaryCard` | `ingredientStock/adjustment/IngredientSummaryCard.tsx` |
| `StockDirectionSelector` | `ingredientStock/adjustment/StockDirectionSelector.tsx` |
| `StockQuantityControl` | `ingredientStock/adjustment/StockQuantityControl.tsx` |
| `StockReasonSelect` | `ingredientStock/adjustment/StockReasonSelect.tsx` |
| `StockNoteField` | `ingredientStock/adjustment/StockNoteField.tsx` |
| `StockImpactPreview` | `ingredientStock/adjustment/StockImpactPreview.tsx` |
| `StockAdjustmentFooter` | `ingredientStock/adjustment/StockAdjustmentFooter.tsx` |
| `StockValidationMessage` | `ingredientStock/adjustment/StockValidationMessage.tsx` |
| Math helpers | `ingredientStock/adjustment/stockAdjustmentMath.ts` |

## Behaviour

| Rule | Result |
|---|---|
| Current stock | From selected `StockRow.quantity_on_hand` (never design hardcodes) |
| Unit | Canonical base unit: `g` when `sold_by_weight`, else `u` (no invented kg conversion) |
| Direction | Add / Remove only (matches design; `set` not exposed in this UI) |
| Impact preview | Live `current → change → new` from direction + quantity |
| Reserved stock | Remove capped at `on_hand − reserved` |
| Reasons | Shared `adjustmentReasonLabels` filtered by ADD/REMOVE-only rules |
| Note | Required, min `ADJUSTMENT_NOTE_MIN_LENGTH` (10) for audit — preserved despite design “optional” |
| Unit cost | Required when adding (API `cost_required`) |
| Save | Disabled until valid; confirm dialog; idempotent `adjustment_id` |
| Unsaved close | Confirm discard |
| Pharmacy lots | Generic adjust blocked; same as before |
| Sync | Existing retail adjust path; no second ledger |

## Ownership

| Concern | Owner |
|---|---|
| Quantity change | `inventory.move_stock` via `manual_adjust` |
| Audit (reason, note, actor) | Canonical adjustment movement |
| Offline / sync | Existing register sync architecture |

## Limitations

- Unit selector shows the single canonical base unit (no multi-unit conversion API on stock rows).
- Serialized IMEI flows stay on Business Pro’s richer adjust modal; desktop ingredient stock path stays non-serial focused.
- Note remains required by API audit rules.

## Test evidence

| Check | Result |
|---|---|
| Desktop Vitest (`ingredientStock`) | **9 passed** |
| Desktop `tsc --noEmit` | **Passed** |
| Production deploy | Not performed |

### Commands

```bash
cd apps/desktop
pnpm exec vitest run src/features/inventory/ingredientStock
pnpm exec tsc -p tsconfig.json --noEmit
```
