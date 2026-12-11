# Inventory Transfers Redesign (Screen 02.16)

Status: **PASSED WITH LIMITATIONS**

Surface: Desktop POS (`apps/desktop`) — Inventory → Transfers tab only.

## Domain identity

**Transfers** and mock “Stock Transfers” are the **same canonical domain**: `/api/v1/inventory/transfers` and shared `StockTransfer`. There is a single tab id `transfers` (label “Transfers”). No second transfer engine or ledger was added.

## Component paths

| Component | Path |
|---|---|
| Panel | `apps/desktop/src/features/inventory/transfers/TransfersPanel.tsx` |
| Header / toolbar | `TransfersPageHeader.tsx`, `TransfersToolbar.tsx` |
| Filters | `TransferFilterDrawer.tsx` (`transferTableFilters`) |
| Table / row / badge / menu | `TransfersDataTable.tsx`, `TransferRow.tsx`, `TransferStatusBadge.tsx`, `TransferActionsMenu.tsx` |
| Create modal | `TransferFormModal.tsx`, `TransferLocationSelector.tsx`, `TransferItemSelector.tsx`, `TransferLineEditor.tsx`, `TransferStockPreview.tsx` |
| Details / receive / timeline | `TransferDetailsDrawer.tsx`, `TransferReceiptPanel.tsx`, `TransferTimeline.tsx`, `TransferApprovalPanel.tsx` |
| Metrics / ship payload | `transferMetrics.ts` |
| Re-export | `panels.tsx` → `export { TransfersPanel } from "./transfers"` |

## API reuse

| Action | Endpoint |
|---|---|
| List | `GET /api/v1/inventory/transfers` |
| Create | `POST /api/v1/inventory/transfers` (`TransferCreate`) |
| Detail | `GET /api/v1/inventory/transfers/{id}` |
| Ship | `POST …/ship` with `TransferShip` (`transfer_line_id` + `serials[{kind,value}]`) |
| Receive | `POST …/receive` |
| Cancel | `POST …/cancel` |

Desktop `shipTransfer` previously sent `{ product_id, serial_id }` — **fixed** to match Business Pro / shared `TransferShip`.

## Lifecycle (backend truth)

`requested` → `in_transit` (ship) → `received` (receive), or `cancelled`.

| Mock label | API status |
|---|---|
| Draft / Pending Approval | `requested` |
| In Transit | `in_transit` |
| Completed | `received` |
| Rejected | *(not in API — omit)* |
| Cancelled | `cancelled` |

No separate approval queue. Create reserves source stock; destination on-hand increases only on **receive**.

## Profile awareness

- Fail closed when capabilities unavailable.
- Pharmacy banner retained (unreleased destination lots).
- Copy adapts item label for F&B (`Ingredient`) vs retail (`Product`).
- No business-type selector; no Excel export (unsupported).

## Synchronization

Online-gated writes; `requestCatalogueSync()` after mutations. No separate POS transfer DB or offline ship/receive queue.

## Test evidence

| Check | Result |
|---|---|
| Desktop `transfers.test.tsx` | **5 passed** |
| `pnpm exec tsc -p tsconfig.json --noEmit` (desktop) | **Passed** (exit 0) |

```bash
cd apps/desktop && pnpm exec vitest run src/features/inventory/transfers/transfers.test.tsx --reporter=dot
cd apps/desktop && pnpm exec tsc -p tsconfig.json --noEmit
```

## Limitations

- Partial receive not in API — receive posts full in-transit quantity  
- No Draft / Pending Approval / Rejected enums beyond the four statuses above  
- Export Excel omitted (no transfer workbook API)  
- Offline create/ship/receive not supported  
- Other Inventory tabs unchanged; no production deploy  
