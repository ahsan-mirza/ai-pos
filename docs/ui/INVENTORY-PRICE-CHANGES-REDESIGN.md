# Inventory Price Changes Redesign (Screen 02.5)

Status: **PASSED WITH LIMITATIONS**

Route: Inventory → `price-changes` · Panel: `apps/desktop/src/features/inventory/priceChanges/`

## Scope

Redesign desktop **Price changes** to the Screen 02.5 layout (header, KPIs, DataTable, filter drawer, create modal, details drawer) using Business Pro’s scheduled-change contract. Pricing and Price Lists tabs are unchanged.

## Components

| Component | Path |
|---|---|
| `PriceChangesPanel` | `priceChanges/PriceChangesPanel.tsx` |
| `PriceChangesPageHeader` | `priceChanges/PriceChangesPageHeader.tsx` |
| `PriceChangeMetricCard` | `priceChanges/PriceChangeMetricCard.tsx` |
| `PriceChangeStatusBadge` | `priceChanges/PriceChangeStatusBadge.tsx` |
| `PriceChangeFormModal` | `priceChanges/PriceChangeFormModal.tsx` |
| `PriceChangeScopeSelector` | Product multi-select only |
| `PriceAdjustmentEditor` | Absolute retail + optional tier cents |
| `PriceChangeScheduleEditor` | `AxizDatePicker` withTime |
| `PriceChangeImpactPreview` | Client before/after via `PriceChangePreview` |
| `PriceChangeDetailsDrawer` | Lines, schedule, creator |
| `PriceChangeActionsMenu` | View / Apply now / Cancel |

## Ownership / sync

| Concern | Owner |
|---|---|
| List / create / apply / cancel | `GET/POST /api/v1/price-lists/changes` (+ cancel/apply) |
| Auto-apply when due | Server job `apply_due` (unchanged) |
| Labels PDF | Business Pro |
| Catalogue sync after apply | Existing POS sync |
| Historical sales | Unchanged — past tickets keep saved prices |

Desktop types alias shared `PriceChange` / `PriceChangeStatus` (`SCHEDULED` \| `APPLIED` \| `CANCELLED`).

## Mock vs backend mapping

| Mock concept | Implementation |
|---|---|
| Failed KPI | **Cancelled** count (no FAILED status) |
| Type: Percentage / Fixed | Always **Scheduled batch** (absolute cents) |
| Scope: category / branch / customer | **Products (N)** only |
| Draft / pending approval | Not supported by API |

## Explicit omissions

- No % / fixed-bump bulk modes or category scopes on this tab
- No edit/duplicate scheduled changes
- No POS-local scheduler or second price-change ledger
- No historical invoice recalculation
- Production deploy not performed

## Test evidence

| Check | Result |
|---|---|
| `priceChanges` + `parityApi` + `pricing` tests | **21 passed** (3 files) |
| `pnpm exec tsc -p tsconfig.json --noEmit` | **Passed** (exit 0) |
| API scheduled-change coverage | Existing `apps/api/tests/test_price_lists.py` |

```bash
cd apps/desktop
pnpm exec vitest run src/features/inventory/priceChanges/priceChanges.test.tsx src/features/inventory/parityApi.test.ts src/features/inventory/pricing/pricing.test.tsx --reporter=dot
pnpm exec tsc -p tsconfig.json --noEmit
```
