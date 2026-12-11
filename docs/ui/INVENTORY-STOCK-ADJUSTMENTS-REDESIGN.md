# Inventory Stock Adjustments Redesign (Screen 02.11)

Status: **PASSED WITH LIMITATIONS**

Route: register `view === "inventory"` · Tab id: `adjustments`

## Scope

Touch-first redesign of **Inventory & Stock → Stock Adjustments** in `apps/desktop` to match Menu Items / Categories structure and the Screen 02.11 reference, with Business Pro (`POST /api/v1/inventory/adjust` + movements ledger) as the functional source of truth.

**Changed (this tab only):**

- New building blocks under [`apps/desktop/src/features/inventory/stockAdjustments/`](../../apps/desktop/src/features/inventory/stockAdjustments/)
- New Inventory tab `adjustments` (“Stock Adjustments”) with `Permission.InventoryAdjustStock` (same gate as Stock counts)
- Wired from [`InventoryPage`](../../apps/desktop/src/features/inventory/InventoryPage.tsx) / [`panels.tsx`](../../apps/desktop/src/features/inventory/panels.tsx)
- `MovementRow` aligned with shared `StockMovement`; typed `adjust` → `ManualAdjustment` / `ManualAdjustmentResult`
- Create modal reuses [`ingredientStock/StockAdjustmentModal`](../../apps/desktop/src/features/inventory/ingredientStock/StockAdjustmentModal.tsx) (existing `move_stock` path)

**Not changed:** Stock Transfers, Stock counts, other Inventory tabs’ content, historical movements, production deploy.

## Component map

| Component | Path |
|---|---|
| `StockAdjustmentsPageHeader` | `stockAdjustments/StockAdjustmentsPageHeader.tsx` |
| `StockAdjustmentsToolbar` | `stockAdjustments/StockAdjustmentsToolbar.tsx` |
| `StockAdjustmentFilterDrawer` | `stockAdjustments/StockAdjustmentFilterDrawer.tsx` |
| `StockAdjustmentsDataTable` | `stockAdjustments/StockAdjustmentsDataTable.tsx` |
| `StockAdjustmentRow*` | `stockAdjustments/StockAdjustmentRow.tsx` |
| `AdjustmentDirectionBadge` | `stockAdjustments/AdjustmentDirectionBadge.tsx` |
| `AdjustmentStatusBadge` | `stockAdjustments/AdjustmentStatusBadge.tsx` (Posted only for this path) |
| `StockAdjustmentActionsMenu` | `stockAdjustments/StockAdjustmentActionsMenu.tsx` |
| `StockAdjustmentModal` | re-export of stock-panel modal |
| `AdjustmentItemSelector` | `stockAdjustments/AdjustmentItemSelector.tsx` |
| `AdjustmentQuantityEditor` | re-export `StockQuantityControl` |
| `AdjustmentReasonSelector` | re-export `StockReasonSelect` |
| `AdjustmentImpactPreview` | re-export `StockImpactPreview` |
| `AdjustmentApprovalPanel` | documents immediate-post policy |
| `AdjustmentDetailsDrawer` | `stockAdjustments/AdjustmentDetailsDrawer.tsx` |
| `AdjustmentAuditTimeline` | `stockAdjustments/AdjustmentAuditTimeline.tsx` |
| `AdjustmentExport` | local CSV of loaded rows |
| Panel | `stockAdjustments/StockAdjustmentsPanel.tsx` |

## Behaviour

| Rule | Result |
|---|---|
| List source | `GET /inventory/movements` filtered to `manual_adjustment` + `AUDIT_ADJUSTMENT` / `DAMAGE_SHRINKAGE` |
| Create | `POST /inventory/adjust` with client `adjustment_id` UUID (idempotent); writes via server `move_stock` |
| Adj. no. | Display helper `ADJ-{first 8 of reference_id}` — **not** a separate document sequence |
| Status | Always **Posted** for successful ledger rows; Draft/Pending belong to **Stock counts** |
| Export | Local CSV of loaded rows — **no** server Excel endpoint for adjustments |
| Preview | UI projected on-hand only; server validates and authorizes the write |
| Offline | Online-gated; never queues unsupported stock writes as accepted |
| Reverse/delete | Not offered — compensating adjustment only; history preserved |
| Pharmacy | Tab omitted (lot lifecycle instead); panel shows N/A if opened |

## Stock integrity

- Authoritative path: `inventory_levels` + `stock_movements` via existing `POST /adjust` / `move_stock`
- No second ledger; no direct overwrite of on-hand from the UI
- Reservations respected in the shared modal (`removableUnits`)
- Historical sale/purchase/movement rows are never edited

## Profile applicability

| Profile | Tab |
|---|---|
| grocery / electronics / wholesale / fashion / laundry / restaurant / cafe / quick_service | Yes when user has `inventory:adjust_stock` |
| pharmacy | Tab omitted; lot workflows instead |

No business-type selector. Item label adapts (Ingredient vs Item) for F&B.

## Ownership & synchronization

Canonical APIs shared with Business Pro Stock page. Catalogue sync requested after successful adjust. Sync status remains the existing register pipeline — this screen does not invent a parallel sync engine.

## Screenshots

![Stock Adjustments screen reference](./assets/stock-adjustments-screen-reference.jpg)

Reference includes Draft status and server Excel; this implementation follows API capability and omits unsupported document-workflow fields.

## Test evidence

| Check | Result |
|---|---|
| Desktop Vitest (`stockAdjustments`, `tabs`, `ingredientStock`) | **18 passed** |
| `pnpm exec tsc -p tsconfig.json --noEmit` (`apps/desktop`) | **Passed** |
| `pnpm exec tsc -p tsconfig.json --noEmit` (`apps/web`) | **Passed** |
| API pytest (`-k "adjust or movement"`) | **13 passed** |
| Production deploy | Not performed |

### Commands

```bash
cd apps/desktop
pnpm exec vitest run src/features/inventory/stockAdjustments/stockAdjustments.test.tsx src/features/inventory/tabs.test.ts src/features/inventory/ingredientStock/ingredientStock.test.tsx
pnpm exec tsc -p tsconfig.json --noEmit

cd apps/web
pnpm exec tsc -p tsconfig.json --noEmit

cd apps/api
.venv\Scripts\python.exe -m pytest tests/ -k "adjust or movement" -q
```

## Limitations

- No ADJ-###### document sequence, Draft/Posted approval workflow, or force-reverse API for manual adjusts.
- Export is client CSV of the loaded list, not a workbook endpoint.
- List is the movements ledger filtered to manual adjustments (limit 200 per load), not a separate adjustments document table.
- Stock counts remain the separate CNT- approval workflow under the Counts tab.
