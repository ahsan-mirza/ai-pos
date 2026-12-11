# Add-ons Modal Redesign

Status: **PASSED WITH LIMITATIONS**

Modal: Inventory → Modifiers → **Create / Edit Add-ons** (`apps/desktop`)

## Scope

Matured the Create/Edit add-ons (modifier group) modal to match the generated design. Persistence still uses canonical menu APIs shared with Business Pro.

**Not changed:** portion pricing, checkout modifier snapshots, VAT/discounts, historical sales, recipe consumption, other Inventory tabs, production deploy.

## Component map

| Component | Path |
|---|---|
| `ModifierFormModal` | `modifiers/ModifierFormModal.tsx` (orchestrator) |
| `AddonModalShell` | `modifiers/addonModal/AddonModalShell.tsx` |
| `AddonModalHeader` | `modifiers/addonModal/AddonModalHeader.tsx` |
| `AddonGroupDetails` | `modifiers/addonModal/AddonGroupDetails.tsx` |
| `AddonSelectionRules` | `modifiers/addonModal/AddonSelectionRules.tsx` |
| `AddonOptionsEditor` | `modifiers/addonModal/AddonOptionsEditor.tsx` |
| `AddonOptionRow` | `modifiers/addonModal/AddonOptionRow.tsx` |
| `AddonPriceInput` | `modifiers/addonModal/AddonPriceInput.tsx` |
| `AddonOptionActions` | `modifiers/addonModal/AddonOptionActions.tsx` |
| `AddonPriceSummary` | `modifiers/addonModal/AddonPriceSummary.tsx` |
| `AddonModalFooter` | `modifiers/addonModal/AddonModalFooter.tsx` |
| `AddonValidationSummary` | `modifiers/addonModal/AddonValidationSummary.tsx` |
| Limits + validation | `modifiers/modifierMetrics.ts` |

## Behaviour

| Rule | Result |
|---|---|
| Visibility | `modifiersApplicable(profile, enabled)` — restaurant / cafe / QSR with `menu_modifiers` |
| Unavailable | Concise banner when profile missing or capability off (panel entry) |
| Group name | Required, max 80 (`ModifierGroupIn`) |
| Status | Active on the till (`is_active`) |
| Min / max select | 0–20 / 1–20; min cannot exceed max; 0 min = optional |
| Options | 1–40 rows; name, price delta, default; reorder via up/down; remove |
| Price change | Major units → `price_delta_cents`; negatives allowed within ±1_000_000 |
| Defaults | Count cannot exceed `max_select` |
| Product links | Existing “Offered on” assignment via `PUT …/products/{id}/modifier-groups` |
| Save | `POST/PUT /api/v1/menu/modifier-groups` then product link sync |
| Sync | Existing `requestCatalogueSync()` after successful save |
| Portions | Explicitly separate; info callout in modal |

## Ownership

| Concern | Owner |
|---|---|
| Group / option records | `menu_service` + `ModifierGroupIn` |
| Product assignment | `set_product_groups` |
| Checkout pricing | Existing modifier selection + price snapshot path |
| Offline cache | Existing catalogue SQLite sync (unchanged) |

## Limitations

- Drag-and-drop reorder is represented visually; reorder uses accessible up/down controls (no new DnD dependency).
- Per-option inactive toggle is not in the redesign (matches Business Pro modal: inactive options are those removed from the list and soft-retired on save).
- Business Pro web `GroupModal` was not restyled in this pass; desktop is the redesign target.

## Test evidence

| Check | Result |
|---|---|
| Desktop Vitest (`modifiers`) | **7 passed** |
| Desktop `tsc --noEmit` | **Passed** |
| API `tests/test_menu.py` | **6 passed** |
| Production deploy | Not performed |

### Commands

```bash
cd apps/desktop
pnpm exec vitest run src/features/inventory/modifiers
pnpm exec tsc -p tsconfig.json --noEmit
```

### Screenshots

Reference design: generated **Edit Add-ons** modal (header icon, group details card, compact option rows, sticky footer). Live UI follows that structure with AxizPOS inventory controls.
