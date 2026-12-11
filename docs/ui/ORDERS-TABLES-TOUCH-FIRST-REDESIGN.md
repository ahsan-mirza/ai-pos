# Orders & Tables Touch-First Redesign

Status: **PASSED WITH LIMITATIONS**

Route: register `view === "orders"` · Panel tree: `OrdersPage` / `OrdersTablesPage` → floor grid + selected-order panel

## Scope

Touch-first redesign of **Orders & Tables** in `apps/desktop` while preserving the existing AxizPOS white icon rail, top utility navbar, and dark bottom status bar. Order, table, payment, kitchen, inventory, and sync logic are unchanged.

**Changed (this screen only):**

- Component extraction under [`apps/desktop/src/features/orders/`](../../apps/desktop/src/features/orders/)
- Prominent **order number** on table cards, unassigned tabs, selected-panel header, clear confirmation, customer display, and KDS tickets (`Order.number` ≡ `DiningTable.order_number` ≡ `KitchenTicket.number`)
- Safe elapsed-time handling for invalid / future timestamps
- Confirmation copy for table clear (no silent discard; manager approval for sent kitchen lines retained)

**Not changed:** Shell navigation, checkout pricing engine, separate sync engines, unrelated POS screens, production deploy.

## Component map

| Component | Path |
|---|---|
| `OrdersTablesPage` / `OrdersPage` | `orders/OrdersTablesPage.tsx`, `orders/OrdersPage.tsx` |
| `OrdersTablesHeader` | `orders/OrdersTablesHeader.tsx` |
| `OrdersTablesToolbar` | `orders/OrdersTablesToolbar.tsx` |
| `TableSectionSelector` | `orders/TableSectionSelector.tsx` |
| `TableStatusLegend` | `orders/TableStatusLegend.tsx` |
| `TableGrid` | `orders/TableGrid.tsx` (wraps shared `FloorBoard`) |
| `TableCard` | `orders/TableCard.tsx` → `FloorTableCard` / `TableGridNode` |
| `TableStatusBadge` | `orders/TableStatusBadge.tsx` |
| `TableOccupancyIndicator` | `orders/TableOccupancyIndicator.tsx` |
| `UnassignedOrdersSection` | `orders/UnassignedOrdersSection.tsx` |
| `UnassignedOrderCard` | `orders/UnassignedOrderCard.tsx` |
| `SelectedTablePanel` | `orders/SelectedTablePanel.tsx` |
| `TableDetailsHeader` | `orders/TableDetailsHeader.tsx` |
| `TableSeatSelector` | `orders/TableSeatSelector.tsx` |
| `OrderItemSearch` | `orders/OrderItemSearch.tsx` |
| `TableOrderLine` | `orders/TableOrderLine.tsx` |
| `OrderTotalsPanel` | `orders/OrderTotalsPanel.tsx` |
| `TableActionToolbar` | `orders/TableActionToolbar.tsx` |
| `TableClearConfirmation` | `orders/TableClearConfirmation.tsx` |
| `TableDetailsDrawer` | `orders/TableDetailsDrawer.tsx` |
| `OrderNumberBadge` | `orders/OrderNumberBadge.tsx` |

## Order number hierarchy

| Surface | How guests / kitchen see `#N` |
|---|---|
| Floor table card | `TableGridNode` order chip from `DiningTable.order_number` |
| Tabs without a table | `OrderNumberBadge` on `UnassignedOrderCard` |
| Selected order panel | Large `OrderNumberBadge` in `TableDetailsHeader` |
| Kitchen print / KDS | `KitchenTicket.number` (same sequence); KDS header badge enlarged |
| Customer waiting display | `DisplayState.orderNumber` published from checkout settlement |

## Profile / capabilities

| Capability | Behaviour |
|---|---|
| `Capability.Tables` | Floor plan + seat/move/clear; otherwise tab-only workspace |
| `Capability.Kds` | Send-to-kitchen + ticket print |
| `Capability.SplitBills` | Split action |
| `Capability.DeliveryChannels` | Incoming deliveries strip |
| Active Business Pro profile only | No cross-profile table UI; sections come from the live floor payload |

## Lifecycle coverage

| Flow | Implementation |
|---|---|
| Seat free table | Guest-count modal → open dine-in order |
| Resume occupied | `resumeOrder(orderId)` — never invents a new order |
| Unassigned takeaway/delivery | Unassigned section; open by existing id |
| Add / edit / void lines | Existing `ordersApi` + quantity helpers |
| Totals | `order.open_cents` from server; settlement uses checkout pricing |
| Move / Merge / Split | Existing APIs + confirmation prompts |
| Clear table | `TableClearConfirmation` → void via orders service; manager gate for sent lines |
| Offline | Existing SQLite / offline queue paths unchanged |

## Screenshots

Reference: uploaded POS Tables screenshot (functional) and design mock (visual) — white icon rail preserved; dark expanded sidebar from the mock was **not** adopted.

## Test evidence

| Check | Result |
|---|---|
| Desktop Vitest (`ordersTables` + order helpers) | **20 passed** |
| `pnpm exec tsc -p tsconfig.json --noEmit` (`apps/desktop`) | **Passed** (exit 0) |
| Production deploy | Not performed |

### Commands

```bash
cd apps/desktop
pnpm exec vitest run src/features/orders/ordersTables.test.tsx src/features/orders/tableQuantity.test.ts src/features/orders/idempotencyKey.test.ts src/features/orders/kitchen.test.ts --reporter=dot
pnpm exec tsc -p tsconfig.json --noEmit
```

## Limitations

- FloorBoard already owns section chips / status filter / search; `OrdersTablesToolbar` / `TableSectionSelector` are available for secondary layouts and are not duplicated inside FloorBoard.
- Full zoom screenshot capture (100–200%) not re-shot this pass; prior zoom evidence lives under `docs/ui-ux/zoom-evidence` where applicable.
- Customer display shows order number when paying a settled tab; live kitchen status on the waiting display remains optional (`kitchenStatus` field reserved).
- Grid/List toggle for tables is not added — floor cards remain the supported floor view.
