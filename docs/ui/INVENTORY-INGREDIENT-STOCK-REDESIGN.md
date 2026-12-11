# Ingredient Stock Redesign (Screen 02.1)

Status: **PASSED WITH LIMITATIONS**

Route: Inventory → `stock` tab · Panel: `StockPanel` under `apps/desktop/src/features/inventory/ingredientStock/`

## Scope

Redesign desktop **Ingredient stock** (F&B) / **Stock** (other profiles) to match AxizPOS Screen 02.1 using shared `DataTable` / FilterDrawer / `RowActionsMenu`, while keeping the existing adjust + movements ledger. Other inventory tabs are unchanged.

## Components

| Component | Role |
|---|---|
| `InventoryPageHeader` | Title, subtitle, branch label/picker, F&B Menu availability |
| `InventoryMetricCard` | On hand / Low / Out / Scope KPIs from `StockSummary` |
| `StockStatusBadge` | `ok` / `low` / `out` / `over` / `unavailable` with icons |
| `InventoryEmptyState` | Guided empty when search/filters miss |
| `StockAdjustmentModal` | Existing `POST /inventory/adjust` workflow (modes, reason, note ≥ 10, idempotent `adjustment_id`) |
| `MovementHistoryDrawer` | Existing `GET /inventory/movements` history |
| `StockPanel` | Orchestrates header, metrics, DataTable, filters, row menu, Adjust/Receive |

## Ownership

| Concern | Owner | Notes |
|---|---|---|
| Ledger math / stock rows | API `GET /inventory/stock` | Desktop types alias shared `StockRow` (includes `thumb_url`) |
| Adjust write | `POST /inventory/adjust` | Confirmation + note min length; pharmacy lot-controlled blocked |
| Movement history | `GET /inventory/movements` | Row menu → drawer |
| Receive stock | Purchase orders tab | Toolbar CTA calls `setTab("purchase-orders")` — no second receive API |
| Menu availability | F&B only | Toggles `view=menu` on the same stock endpoint |
| Non-F&B copy | `tabs.ts` + panel | Label stays **Stock**; Menu availability hidden |

## Receive = PO handoff

`InventoryPage` passes `onOpenPurchaseOrders={() => setTab("purchase-orders")}` into `StockPanel` only. The toolbar **Receive stock** button invokes that callback. Receiving remains PO-based; this redesign does not invent a standalone receive ledger.

## Explicit omissions

- No redesign of Menu Items, Pricing, POs UI, counts, transfers, or other inventory tabs
- No new SQLite stock table or duplicate stock math
- No changes to move_stock / reservation / allocation rules
- No API / Rust changes for this pass
- Production deploy not performed

## Test evidence

| Check | Result |
|---|---|
| `ingredientStock` + `parityApi` + tabs / tab navigation | **21 passed** (4 files) |
| `pnpm exec tsc -p tsconfig.json --noEmit` | **Passed** (exit 0) |
| API / Rust | Unchanged |

```bash
cd apps/desktop
pnpm exec vitest run src/features/inventory/ingredientStock/ingredientStock.test.tsx src/features/inventory/parityApi.test.ts src/features/inventory/tabs.test.ts src/features/inventory/InventoryTabNavigation.test.tsx --reporter=dot
pnpm exec tsc -p tsconfig.json --noEmit
```
