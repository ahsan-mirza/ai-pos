# Sale History Touch-First Redesign

Status: **PASSED WITH LIMITATIONS**

Route: register `view === "bills"` · Panel tree: `BillHistoryPage` / `SaleHistoryPage` → DataTable + selected-bill panel

## Scope

Touch-first redesign of **Sale History** in `apps/desktop` to match the attached Sale History composition while preserving the existing AxizPOS **white icon-only** left rail, top utility navbar, and dark bottom status bar.

Sales, payment, return, cancellation, invoice numbering, and synchronization logic are unchanged.

**Changed (this screen only):**

- Component kit under [`apps/desktop/src/features/restaurant/saleHistory/`](../../apps/desktop/src/features/restaurant/saleHistory/)
- Visual parity with Sale History mock: header **Refresh + New Sale** only; toolbar **Search + Filters + date range + Export**; metric cards; table columns **Invoice / Date & Time / Customer / Type / Total (currency) / Payment / Status**; detail panel Bill Details (items + totals + payment) + **Print Bill / Refund / More Actions**
- Items column removed from the list so Total / Payment / Status stay visible on POS widths
- Profile-aware channel column/filters only when the verified tenant profile supports them

**Not changed:** Checkout, payment processing, invoice numbering, historical sale mutation, shell navigation, production deploy.

## Shell preservation

- Narrow **white** icon-only left rail retained (`SidebarNav`)
- Dark expanded sidebar from the design mock was **not** adopted
- Top utility bar and dark bottom status bar unchanged

## Component map

| Component | Path |
|---|---|
| `SaleHistoryPage` / `BillHistoryPage` | `restaurant/BillHistoryPage.tsx` |
| `SaleHistoryHeader` | `saleHistory/SaleHistoryHeader.tsx` |
| `SaleHistoryMetricCards` / `SaleMetricCard` | `saleHistory/SaleHistoryMetricCards.tsx`, `SaleMetricCard.tsx` |
| `SaleHistoryToolbar` | `saleHistory/SaleHistoryToolbar.tsx` |
| `SaleHistoryFilterDrawer` | `saleHistory/SaleHistoryFilterDrawer.tsx` (shared FilterDrawer via DataTable) |
| `SaleHistoryDataTable` | `saleHistory/SaleHistoryDataTable.tsx` |
| `SaleHistoryRow` cells | `saleHistory/SaleHistoryRow.tsx` |
| `InvoiceStatusBadge` | `saleHistory/InvoiceStatusBadge.tsx` |
| `PaymentMethodBadge` | `saleHistory/PaymentMethodBadge.tsx` |
| `SaleChannelBadge` | `saleHistory/SaleChannelBadge.tsx` |
| `SaleRowActionsMenu` | `saleHistory/SaleRowActionsMenu.tsx` |
| `SaleDetailsPanel` (`BillDetail`) | `saleHistory/SaleDetailsPanel.tsx` |
| `SaleDetailsHeader` / `SaleDetailsTabs` | matching files under `saleHistory/` |
| `SaleItemsTable` / `SaleTotalsPanel` | matching files under `saleHistory/` |
| `SalePaymentDetails` / `SaleActivityTimeline` | matching files under `saleHistory/` |
| `SaleBulkActionToolbar` | `saleHistory/SaleBulkActionToolbar.tsx` |
| `SaleReturnModal` / `SaleCancelDialog` | `saleHistory/SaleReturnModal.tsx` |
| `SalePrintPreview` helpers | `saleHistory/SalePrintPreview.tsx` |
| `SaleEmptyState` | `saleHistory/SaleEmptyState.tsx` |

## Historical integrity

| Rule | Result |
|---|---|
| Line prices / tax / totals | Copied from saved sale (`billFromServer` / `billFromShift`) — never repriced |
| KPI cards | SQLite archive aggregates when present; otherwise `billKpis` over the date window (not the page slice alone for SQL path) |
| Trend % on metric cards | **Omitted** — no authorized trend API; never fabricated |
| Returns / cancel | Existing return workflow + reason dialog → return |
| Print / reprint | Canonical `shiftSaleReceipt` + `duplicateReceipt` |
| Status changes | UI never invents paid/cancelled; badges map canonical `sale.status` / payment flags (`paid` → **Completed**) |

## Profile awareness

| Profile | Channel column / filters |
|---|---|
| Restaurant / Cafe / Quick Service | Shown when `foodAndBeverage` |
| Wholesale & Retail | Wholesale / Retail options |
| Laundry | Laundry / Sales |
| Electronics / Grocery / Fashion (default) | Channel column hidden |
| Profile snapshot unavailable | Fail closed — no channel chrome |

## Screenshots

Reference: attached Sale History mock (visual). Functional reference: live POS Sale History with white icon rail.

## Test evidence

| Check | Result |
|---|---|
| Desktop Vitest (`billHistory`, `billDetail`, `saleHistory`) | **16 passed** |
| `pnpm exec tsc -p tsconfig.json --noEmit` (`apps/desktop`) | **Passed** (exit 0) |
| Live POS visual pass vs mock | Header/toolbar/metrics/detail footer aligned; Payment + Status always shown |
| Production deploy | Not performed |

### Commands

```bash
cd apps/desktop
pnpm exec vitest run src/features/restaurant/billHistory.test.ts src/features/restaurant/billDetail.test.tsx src/features/restaurant/saleHistory/saleHistory.test.tsx --reporter=dot
pnpm exec tsc -p tsconfig.json --noEmit
```

## Limitations

- Metric trend percentages from the mock are not shown (no canonical trend API).
- Item thumbnails use initials placeholders — saved sales do not carry menu photos on the bill archive payload.
- Card last-four / Visa branding is not shown unless present on tender records (never invented).
- Dark expanded sidebar from the mock is intentionally not used.
