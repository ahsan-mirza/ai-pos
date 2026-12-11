# Inventory Purchase Orders Redesign (Screen 02.15)

Status: **PASSED WITH LIMITATIONS**

Route: register `view === "inventory"` · Tab id: `purchase-orders`

## Scope

Touch-first redesign of **Inventory & Stock → Purchase Orders** in `apps/desktop` to match Menu Items / Categories / Brands structure and the Screen 02.15 reference, with Business Pro (`apps/web` PurchaseOrdersPage + `/api/v1/inventory/purchase-orders*`) as the functional source of truth.

**Changed (this tab only):**

- New building blocks under [`apps/desktop/src/features/inventory/purchaseOrders/`](../../apps/desktop/src/features/inventory/purchaseOrders/)
- Legacy inline `PurchaseOrdersPanel` removed from [`panels.tsx`](../../apps/desktop/src/features/inventory/panels.tsx); re-exported from the folder
- Desktop `PurchaseOrder` type widened toward shared `PurchaseOrder` (`expected_at`, receipts, timestamps)
- Typed create/update/receive bodies as shared `PurchaseOrderCreate` / `ReceiveRequest`

**Not changed:** Other Inventory tabs (including Transfers), shell, historical purchase records, production deploy.

## Component map

| Component | Path |
|---|---|
| `PurchaseOrdersPageHeader` | `purchaseOrders/PurchaseOrdersPageHeader.tsx` |
| `PurchaseOrdersToolbar` | `purchaseOrders/PurchaseOrdersToolbar.tsx` |
| `PurchaseOrderFilterDrawer` | `purchaseOrders/PurchaseOrderFilterDrawer.tsx` |
| `PurchaseOrdersDataTable` | `purchaseOrders/PurchaseOrdersDataTable.tsx` |
| `PurchaseOrderRow*` | `purchaseOrders/PurchaseOrderRow.tsx` |
| `PurchaseOrderStatusBadge` | `purchaseOrders/PurchaseOrderStatusBadge.tsx` |
| `PurchaseOrderActionsMenu` | `purchaseOrders/PurchaseOrderActionsMenu.tsx` |
| `PurchaseOrderFormModal` | `purchaseOrders/PurchaseOrderFormModal.tsx` |
| `PurchaseOrderSupplierSelector` | `purchaseOrders/PurchaseOrderSupplierSelector.tsx` |
| `PurchaseOrderItemSelector` | `purchaseOrders/PurchaseOrderItemSelector.tsx` |
| `PurchaseOrderLineEditor` | `purchaseOrders/PurchaseOrderLineEditor.tsx` |
| `PurchaseOrderTotals` | `purchaseOrders/PurchaseOrderTotals.tsx` |
| `PurchaseOrderReceiptPanel` | `purchaseOrders/PurchaseOrderReceiptPanel.tsx` |
| `PurchaseOrderDetailsDrawer` | `purchaseOrders/PurchaseOrderDetailsDrawer.tsx` |
| `PurchaseOrderTimeline` | `purchaseOrders/PurchaseOrderTimeline.tsx` |
| Panel | `purchaseOrders/PurchaseOrdersPanel.tsx` |

## Behaviour

| Rule | Result |
|---|---|
| Layout | Header + DataTable search/filters + pagination; **no** KPI cards |
| Import/Export | **Omitted** — no PO workbook API |
| Lifecycle | `draft` → `ordered` (place) → `partially_received` / `received` (receive); cancel when nothing received |
| Statuses | Only the five API statuses — **no** Approved / Sent / Pending Approval / Rejected |
| Totals | `total_cost_cents` = Σ qty × unit cost; **no** tax/discount lines on PO API |
| Supplier | `supplier_name` text (create schema has no supplier FK) |
| Stock integrity | Create/place/edit/cancel never raise on-hand; stock books only via `POST …/receive` |
| Expected date | `expected_at` on create + list/detail |
| Pharmacy | Tab labeled Receiving; lot + expiry required on lot-controlled receive lines |
| Offline | Writes online-gated; require store-bound sign-in to create |

## Profile applicability

All inventory profiles that already list `purchase-orders` (grocery, electronics, wholesale, fashion, food, laundry, pharmacy). Copy adapts (ingredient vs product vs Receiving). Fail-closed when the tenant profile snapshot is unavailable.

## Ownership & synchronization

Canonical APIs shared with Business Pro. Retail allowlist already covers `/api/v1/inventory`. `requestCatalogueSync()` after writes. No separate purchasing or sync engine.

## Screenshots

![Purchase Orders screen reference](./assets/purchase-orders-screen-reference.jpg)

Reference includes Import/Export and Approved/Sent badges; this implementation follows API capability and maps only existing statuses.

## Test evidence

| Check | Result |
|---|---|
| Desktop Vitest (`purchaseOrders`) | **3 passed** |
| `pnpm exec tsc -p tsconfig.json --noEmit` (`apps/desktop`) | **Passed** |
| `pnpm exec tsc -p tsconfig.json --noEmit` (`apps/web`) | **Passed** |
| API pytest (`purchase_order or PurchaseOrder or receive`) | **10 passed** |
| Production deploy | Not performed |

### Commands

```bash
cd apps/desktop
pnpm exec vitest run src/features/inventory/purchaseOrders/purchaseOrders.test.tsx src/features/inventory/tabs.test.ts
pnpm exec tsc -p tsconfig.json --noEmit

cd apps/web
pnpm exec tsc -p tsconfig.json --noEmit

cd apps/api
.venv\Scripts\python.exe -m pytest tests/ -k "purchase_order or receiving" -q
```

## Limitations

- No Approve/Sent/Rejected workflow beyond `ordered`.
- No tax/discount on PO lines; no server Import/Export.
- Supplier is a free-text name on create (matches Business Pro).
- Offline SQLite PO drafts are not a separate feature — writes remain online-gated.
