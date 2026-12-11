# Kitchen Display (KDS) — Real-Time Redesign

Register-embedded Kitchen Display in `apps/desktop`, matching the AxizPOS four-column board design and the existing Business Pro / API kitchen contract. Checkout, Orders & Tables, payments, inventory, and order-management flows are preserved; KDS reuses the canonical ticket model and live transports.

## Reusable component paths

| Component | Path |
| --- | --- |
| `KitchenDisplayPage` | `apps/desktop/src/features/kitchenDisplay/KitchenDisplayPage.tsx` |
| `KitchenDisplayHeader` | `apps/desktop/src/features/kitchenDisplay/KitchenDisplayHeader.tsx` |
| `KitchenConnectionIndicator` | `apps/desktop/src/features/kitchenDisplay/KitchenConnectionIndicator.tsx` |
| `KitchenDisplayToolbar` | `apps/desktop/src/features/kitchenDisplay/KitchenDisplayToolbar.tsx` |
| `KitchenOrderTypeFilter` | `apps/desktop/src/features/kitchenDisplay/KitchenOrderTypeFilter.tsx` |
| `KitchenWorkflowBoard` | `apps/desktop/src/features/kitchenDisplay/KitchenWorkflowBoard.tsx` |
| `KitchenWorkflowColumn` | `apps/desktop/src/features/kitchenDisplay/KitchenWorkflowColumn.tsx` |
| `KitchenOrderCard` | `apps/desktop/src/features/kitchenDisplay/KitchenOrderCard.tsx` |
| `KitchenOrderHeader` | `apps/desktop/src/features/kitchenDisplay/KitchenOrderHeader.tsx` |
| `KitchenOrderItem` | `apps/desktop/src/features/kitchenDisplay/KitchenOrderItem.tsx` |
| `KitchenItemStatus` | `apps/desktop/src/features/kitchenDisplay/KitchenItemStatus.tsx` |
| `KitchenPreparationTimer` | `apps/desktop/src/features/kitchenDisplay/KitchenPreparationTimer.tsx` |
| `KitchenPriorityBadge` | `apps/desktop/src/features/kitchenDisplay/KitchenPriorityBadge.tsx` |
| `KitchenOrderActions` | `apps/desktop/src/features/kitchenDisplay/KitchenOrderActions.tsx` |
| `KitchenOrderUpdateModal` | `apps/desktop/src/features/kitchenDisplay/KitchenOrderUpdateModal.tsx` |
| `KitchenOrderDetailsDrawer` | `apps/desktop/src/features/kitchenDisplay/KitchenOrderDetailsDrawer.tsx` |
| `KitchenStationSelector` | `apps/desktop/src/features/kitchenDisplay/KitchenStationSelector.tsx` |
| `KitchenCompletedOrders` | `apps/desktop/src/features/kitchenDisplay/KitchenCompletedOrders.tsx` |
| `KitchenActivityTimeline` | `apps/desktop/src/features/kitchenDisplay/KitchenActivityTimeline.tsx` |
| `KitchenEmptyState` | `apps/desktop/src/features/kitchenDisplay/KitchenEmptyState.tsx` |
| `KitchenSyncEventHandler` | `apps/desktop/src/features/kitchenDisplay/KitchenSyncEventHandler.ts` |
| `KitchenOrderStatusSync` | `apps/desktop/src/features/kitchenDisplay/KitchenOrderStatusSync.ts` |
| `KitchenReconnectManager` | `apps/desktop/src/features/kitchenDisplay/KitchenReconnectManager.ts` |
| Live client | `apps/desktop/src/features/kitchenDisplay/live.ts` |
| REST client | `apps/desktop/src/features/kitchenDisplay/kdsApi.ts` |

Shell wiring: `RegisterView` adds `kitchen`; sidebar chef-hat tool navigates to `kitchen` (no longer Orders & Tables). Gated by `Capability.Kds` + F&B profile (hidden for laundry / non-kitchen profiles).

## Before / after

**Before:** Desktop “Kitchen display” opened Orders & Tables. The only ticket board lived in Business Pro web (`apps/web` `/kds`) as a dark full-screen station app with device activation.

**After:** Desktop shows the light four-column Kanban (Incoming / Preparing / Ready / Completed) inside the existing AxizPOS shell (navy icon rail, top utilities, bottom status bar). Station selection, search, channel filters, live sync pill, and sync footer match the design; counts come from the loaded board, not mock data.

## Active business profile and enabled kitchen modules

- KDS navigation requires `Capability.Kds` and a food-and-beverage profile (`foodAndBeverage`).
- Laundry and retail-only profiles do not show the kitchen tool; opening `kitchen` redirects to checkout.
- Unsupported / disabled tenants see an explicit not-applicable page (Business Pro remains authoritative — no local business-type selector).
- Ticket actions require `Permission.KdsOperate` (`kds:operate`).

## Canonical order / event APIs reused

| Operation | Endpoint |
| --- | --- |
| Stations | `GET /api/v1/kds/stations?store_id=` |
| Board snapshot / delta | `GET /api/v1/kds/stations/{id}/tickets?since=` |
| Advance status | `POST /api/v1/kds/tickets/{id}/status` `{ status }` |
| Item ready | `POST /api/v1/kds/tickets/{id}/items/{itemId}/ready` |
| Recall | `POST /api/v1/kds/tickets/{id}/recall` |

Statuses remain `NEW | PREPARING | READY | BUMPED` from `@ai-pos/shared-types` (`kitchen.ts`). Display columns are presentation-only over those statuses. Tauri uses the existing `restaurant_request` whitelist (`/api/v1/kds`).

## Real-time transport and event contract

**Kitchen station socket** (`role=kds`):

- `GET/WS /api/v1/ws/live?role=kds&station_id=…`
- Auth frame: `{ type: "auth", token, role: "kds", station_id }`
- Inbound: `kitchen:new-order`, `kitchen:order-updated`, `kitchen:order-cancelled`, `kitchen:status-rejected`
- Outbound status: `{ type: "kitchen:status", ticket_id, status }` (optimistic UI rolled back on reject)

**POS / tables socket** (unchanged):

- `/api/v1/ws/stores/{storeId}/tables?role=pos`
- After kitchen commit, API publishes `ORDER_STATUS_CHANGED` with `order_id`, `ticket_id`, `kitchen_status` (`new|preparing|ready|bumped`), `item_ids`, `updated_at`

Token source matches register table sync: activated terminal API key (`terminalApiKey` / `env.apiKey`).

## Kitchen → POS synchronization evidence

1. KDS advances ticket via WebSocket `kitchen:status` or REST `/status`.
2. Backend commits and broadcasts `ORDER_STATUS_CHANGED` on the store tables room (`publish_order_status` in `apps/api/app/websockets/table_sync.py`).
3. **Orders & Tables** already patches `Order.items[].kitchen_status` from that event without refresh (`OrdersPage.tsx`).
4. **Checkout** now also:
   - refreshes the floor on `ORDER_STATUS_CHANGED` / `KDS_ITEM_READY`
   - maps `kitchen_status` onto the open table-session lines (`sessionKitchenFromLive`) so the current-sale panel shows Preparing / Ready / Served without reopening the order

Automated lock: `kitchenSync.contract.test.ts` (line-id propagation for preparing → ready → bumped).

## POS → Kitchen synchronization evidence

1. Register `send` creates/fires kitchen tickets; station board receives `kitchen:new-order` (plus 15s poll safety net).
2. Order amendments publish `kitchen:order-updated`; the board preserves ticket/line IDs, diffs via `amendedLineIds`, and highlights only changed/added lines.
3. Cancellations / voids arrive as updated tickets (voided lines struck through) without inventing a second kitchen database.

## Reconnect and missed-event recovery

- Connection pill reflects **transport** health (`connected` / `reconnecting` / `offline` / `sync_error`), not generic internet status.
- On socket reopen, `since` resets and a full board snapshot is polled before incremental frames are trusted (`KitchenReconnectManager`).
- Optimistic status patches keep snapshots; `kitchen:status-rejected` restores the prior ticket and re-polls.
- Offline: live sync footer warns that kitchen changes are not synchronized until reconnect; unsupported transitions surface errors instead of silent discard.

## Tenant / branch security coverage

- Station socket is scoped by `station_id`; cross-station frames are ignored client-side and not delivered by the server room model.
- REST calls go through the activated register / restaurant passthrough for the current tenant store.
- Capability + permission gates prevent unauthorized navigation and ticket mutations.

## Responsive and touch evidence

- CSS Grid board with horizontal scroll on constrained widths; columns min ~17rem.
- Primary actions use ≥48px-equivalent targets (`h-12` / `min-h-[3rem]`).
- Large order numbers, prominent quantities, high-contrast column surfaces (rose / sky / amber / emerald).
- Fullscreen via existing Fullscreen API control on the header.
- Rem-based Tailwind spacing; works with register zoom levels.

## Test commands / results

```bash
pnpm exec vitest run apps/desktop/src/features/kitchenDisplay
pnpm exec tsc -p apps/desktop/tsconfig.json --noEmit
```

Also covered: existing API `apps/api/tests/test_kds.py` (ORDER_STATUS_CHANGED on customer/POS table socket after kitchen status changes).

## Unsupported or outstanding capabilities

- Per-item status only where the API exposes `ready_at` / item-ready endpoint (implemented); no invented item state machine.
- Station routing / sound prefs / density / completed retention use server warn/late minutes and local station preference only — no new central settings UI that overrides Business Pro.
- Print action is shown only when a print handler is wired; register printing still uses existing kitchen print services from Orders when those tickets request print.
- True multi-window dual-client Vitest harness is simulated via the shared event-contract unit test plus API websocket pytest; manual acceptance remains: open Orders/Checkout and KDS on separate sessions and advance a ticket without refresh.
