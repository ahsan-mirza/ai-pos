# Void & Waste Touch-First Redesign (Screen 03.2)

Status: **PASSED WITH LIMITATIONS**

Route: register `view === "void-waste"` · Panel tree: `VoidWastePage` → DataTable + selected-record panel

## Scope

Touch-first redesign of **Void & Waste** in `apps/desktop` to match the Screen 03.2 composition while preserving the existing AxizPOS shell (narrow icon rail, top utility bar, dark status bar).

Business Pro waste (`apps/web` WastePage + inventory adjust / FEFO waste APIs) and desktop cancellation reports remain the functional source of truth.

**Changed (this screen only):**

- Component kit under [`apps/desktop/src/features/voidWaste/`](../../apps/desktop/src/features/voidWaste/)
- Unified All / Voids / Waste tabs, metric cards, search + Filters drawer + date chip, DataTable, detail panel, Record Waste modal
- No second void implementation — open-ticket voids stay on Orders & Tables; paid reversals stay on Returns

**Not changed:** Checkout, Sale History, Expenses, invoice numbering, payment providers, production deploy.

## Shell preservation

- Narrow icon-only left rail retained
- Top language/theme controls and dark bottom status bar unchanged
- Dark expanded sidebar from some mocks is not introduced beyond the existing shell chrome

## Component map

| Component | Path |
|---|---|
| `VoidWastePage` | `voidWaste/VoidWastePage.tsx` |
| `VoidWastePageHeader` | `voidWaste/VoidWastePageHeader.tsx` |
| `VoidWasteMetricCards` / `VoidWasteMetricCard` | matching files |
| `VoidWasteTabs` | `voidWaste/VoidWasteTabs.tsx` |
| `VoidWasteToolbar` | `voidWaste/VoidWasteToolbar.tsx` |
| `VoidWasteFilterDrawer` helpers | `voidWaste/VoidWasteFilterDrawer.tsx` |
| `VoidWasteDataTable` | `voidWaste/VoidWasteDataTable.tsx` |
| `VoidWasteRecordRow` cells | `voidWaste/VoidWasteRecordRow.tsx` |
| `VoidStatusBadge` / `WasteStatusBadge` / `VoidWasteReasonBadge` | matching files |
| `VoidWasteDetailsPanel` | `voidWaste/VoidWasteDetailsPanel.tsx` |
| `VoidOrderDetails` / `WasteItemDetails` | matching files |
| `VoidWasteTotalsPanel` / `VoidWasteAuditTimeline` | matching files |
| `RecordWasteModal` + selectors/editors | matching files |
| `VoidConfirmationModal` | informational only — no parallel void API |
| `VoidWasteExport` | `voidWaste/VoidWasteExport.ts` |

## Metrics integrity

| Card | Source |
|---|---|
| Voided Orders + value | `GET /api/v1/reports/cancellations` (`fully_cancelled` + `partially_cancelled`, `cancelled_value_cents`) |
| Wasted Items | Filtered stock movements (`isWasteMovement`) — **value not invented** when ledger has no valuation |
| Total Loss | Voided value when waste valuation unavailable; otherwise voids + waste |
| Void Rate | `full_cancellation_rate` of **orders created** — not fabricated “% of total sales” |

## Workflows

| Flow | Implementation |
|---|---|
| List voids | Cancellation report rows |
| List waste | Inventory movements filtered to waste reasons |
| Record waste | `inventoryApi.adjust` via `recordIngredientWaste` (existing ledger) |
| Void open orders | Not reimplemented — Orders & Tables / existing order void APIs |
| Paid sale reversal | Returns / refund path unchanged |

## Profile awareness

Waste item search uses the active branch catalogue. Void channel/table fields appear only when present on cancellation rows. No business-type selector and no cross-profile category seeding.

## Test evidence

| Check | Result |
|---|---|
| Desktop Vitest (`voidWaste`) | **6 passed** |
| `pnpm exec tsc -p tsconfig.json --noEmit` (`apps/desktop`) | **Passed** (exit 0) |
| Production deploy | Not performed |

### Commands

```bash
cd apps/desktop
pnpm exec vitest run src/features/voidWaste/voidWaste.test.ts src/features/voidWaste/voidWasteUi.test.tsx --reporter=dot
pnpm exec tsc -p tsconfig.json --noEmit
```

## Limitations

- Waste ledger rows do not expose a canonical valuation on `MovementRow` — value shows as unavailable rather than inventing cost × qty.
- “Loss rate of total sales” from the mock is replaced by honest **void rate of orders created** from the cancellations report.
- Line-level void item thumbnails / table C1 are shown only when the cancellation payload includes them (currently summary rows).
- Offline waste posting remains online-gated by the existing adjust API.
