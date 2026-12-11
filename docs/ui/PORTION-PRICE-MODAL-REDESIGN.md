# Edit Portion Prices Modal Redesign

Status: **PASSED WITH LIMITATIONS**

Surface: register Inventory → Pricing → **Edit portion prices** (`PriceEditorModal` when F&B + ≥2 active portions)

## Scope

Redesigned the desktop **Edit portion prices** modal to match the generated visual reference: content-sized shell, product summary strip, editable portion table, live change summary, before/after preview, and sticky footer.

**Preserved:** portion IDs, `PUT /api/v1/menu/products/{id}/price-options`, retail lowest-active sync, currency rules, shared `portionIssues` / `priceOptionsPayload`, historical sale snapshots, offline block (no durable queue for price writes).

**Not changed:** unrelated product forms, Business Pro `PricingPortionsFields` UI (same APIs/types), production deploy, historical sale prices.

## Component map

| Component | Path |
|---|---|
| `PortionPriceModalShell` | [`apps/desktop/src/features/inventory/pricing/PortionPriceModalShell.tsx`](../../apps/desktop/src/features/inventory/pricing/PortionPriceModalShell.tsx) |
| `PortionPriceModalHeader` | [`apps/desktop/src/features/inventory/pricing/PortionPriceModalHeader.tsx`](../../apps/desktop/src/features/inventory/pricing/PortionPriceModalHeader.tsx) |
| `PortionProductSummary` | [`apps/desktop/src/features/inventory/pricing/PortionProductSummary.tsx`](../../apps/desktop/src/features/inventory/pricing/PortionProductSummary.tsx) |
| `PortionPriceEditorTable` | [`apps/desktop/src/features/inventory/pricing/PortionPriceEditorTable.tsx`](../../apps/desktop/src/features/inventory/pricing/PortionPriceEditorTable.tsx) |
| `PortionPriceRow` | [`apps/desktop/src/features/inventory/pricing/PortionPriceRow.tsx`](../../apps/desktop/src/features/inventory/pricing/PortionPriceRow.tsx) |
| `PortionChangeBadge` | [`apps/desktop/src/features/inventory/pricing/PortionChangeBadge.tsx`](../../apps/desktop/src/features/inventory/pricing/PortionChangeBadge.tsx) |
| `PortionChangeSummary` | [`apps/desktop/src/features/inventory/pricing/PortionChangeSummary.tsx`](../../apps/desktop/src/features/inventory/pricing/PortionChangeSummary.tsx) |
| `PortionPricePreview` | [`apps/desktop/src/features/inventory/pricing/PortionPricePreview.tsx`](../../apps/desktop/src/features/inventory/pricing/PortionPricePreview.tsx) |
| `PortionPriceModalFooter` | [`apps/desktop/src/features/inventory/pricing/PortionPriceModalFooter.tsx`](../../apps/desktop/src/features/inventory/pricing/PortionPriceModalFooter.tsx) |
| Helpers | [`apps/desktop/src/features/inventory/pricing/portionPriceHelpers.ts`](../../apps/desktop/src/features/inventory/pricing/portionPriceHelpers.ts) |
| Orchestrator | [`apps/desktop/src/features/inventory/pricing/PriceEditorModal.tsx`](../../apps/desktop/src/features/inventory/pricing/PriceEditorModal.tsx) |

Shared controls reused: `PosButton` / `PosIconButton`, inventory `Banner` / `PrimaryButton` / `QuietButton` / `control`, `ProductPhoto`, `PriceDisplay`, design-token `primary` (`#F26A21`).

## Layout

- Compact header (utensils icon + title + close)
- Peach product identity strip (image, name, category, portions note)
- Wide: editor + preview left, change summary right
- Narrow: summary stacks under editor; shell becomes a bottom sheet / full-height on small viewports
- Content-sized dialog (`max-h` capped) with **one** scroll body — removes the prior `FormModal` `96vh` blank area for portion edit
- Sticky footer: unsaved status, Cancel, **Save prices**
- Touch targets ≥ `h-11` (2.75rem); rem-based spacing; currency-prefixed price inputs

## Behaviour

| Rule | Result |
|---|---|
| Live summary | Increases / decreases / unchanged / affected from draft vs baseline |
| Unchanged rows | Not counted as affected; Save disabled when nothing meaningful changed |
| Validation | Shared `portionIssues` + save cents `> 0` and ≤2 decimals; field-level messages |
| Add / remove / reorder / active | Supported via existing price-options API + `PriceDraft` (same as menu `PortionPricingEditor`) |
| Save | `replacePriceOptions` then lowest-active `updatePrice` / product fallback |
| Stale baselines | Re-fetch options before write; if server diverged, reload drafts and keep modal open |
| Offline | Banner + Save disabled (existing rule; no inventing an offline queue) |
| Unsaved close | Confirm before discard (Escape, backdrop, Cancel, X) |
| Success | Only after server acknowledgment via existing `onSaved` path |
| Failure | Modal stays open; form state preserved |
| Single-price mode | Unchanged `FormModal` path when not F&B portions |

## Business Pro consistency

Canonical records remain `menu_price_options` / `@ai-pos/shared-types` (`MenuPriceOption`, `PriceDraft`, `priceOptionsPayload`, `portionIssues`). Business Pro continues to edit through `PricingPortionsFields` on the same `PUT …/price-options`. Catalogue sync / register feed unchanged. No separate portion table and no silent overwrite of newer server prices (stale check above).

## Screenshots / reference

Visual reference used for this redesign:

![Edit portion prices reference](./assets/portion-price-modal-reference.jpg)

## Test evidence

| Check | Result |
|---|---|
| Desktop Vitest (`portionPriceModal`, `pricing`, `menuEntry`, `menuItems`) | **31 passed** |
| `pnpm exec tsc -p tsconfig.json --noEmit` (`apps/desktop`) | **Passed** |
| Business Pro Vitest (`portionPricing`, `PricingPortionsFields`) | **15 passed** |
| `pnpm exec tsc -p tsconfig.json --noEmit` (`apps/web`) | **Passed** |
| API pytest (`test_menu.py` portion / register pin save) | **3 passed** |
| Production deploy | Not performed |

### Commands

```bash
cd apps/desktop
pnpm exec vitest run src/features/inventory/pricing/portionPriceModal.test.tsx src/features/inventory/pricing/pricing.test.tsx src/features/inventory/menuEntry.test.ts src/features/inventory/menuItems/menuItems.test.tsx
pnpm exec tsc -p tsconfig.json --noEmit

cd apps/web
pnpm exec vitest run src/features/inventory/portionPricing.test.ts src/features/inventory/PricingPortionsFields.test.tsx
pnpm exec tsc -p tsconfig.json --noEmit

cd apps/api
python -m pytest tests/test_menu.py -k "portion or register_pin_can_save" -q
```

## Limitations

- Drag-and-drop reorder uses up/down controls (same pattern as desktop menu portion editor); grip icon is affordance only.
- Bulk row checkboxes from the mock were not implemented (no bulk portion API in this modal).
- Single-price **Update price** still uses shared near-fullscreen `FormModal`.
- Offline durable queue for portion prices was not invented; live connection remains required.
