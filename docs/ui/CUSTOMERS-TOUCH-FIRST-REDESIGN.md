# Customers Touch-First Redesign

Status: **PASSED WITH LIMITATIONS**

Surface: Desktop POS (`apps/desktop`) — register view `customers` (`CustomerCreditPage` / `CustomersPage`).

## Scope

Redesign the Customers workspace to match the generated layout (header, KPI cards, toolbar, DataTable, right details panel) while preserving the existing shell, Customers/Suppliers tabs, and canonical customer/ledger APIs.

**Suppliers tab is preserved** (not redesigned as a separate product surface).

## Component paths

| Component | Path |
|---|---|
| Page | `apps/desktop/src/features/restaurant/CustomerCreditPage.tsx` (`CustomersPage`) |
| Module | `apps/desktop/src/features/restaurant/customers/` |
| Header / tabs / toolbar | `CustomersPageHeader.tsx`, `CustomerTabs.tsx`, `CustomersToolbar.tsx` |
| Metrics | `CustomerMetricCards.tsx`, `CustomerMetricCard.tsx` |
| Table / row / badges / filters | `CustomersDataTable.tsx`, `CustomerRow.tsx`, `CustomerTypeBadge.tsx`, `CustomerBalanceBadge.tsx`, `CustomerActionsMenu.tsx`, `CustomerFilterDrawer.tsx` |
| Details | `CustomerDetailsPanel.tsx`, `CustomerFinancialSummary.tsx`, `CustomerOpenInvoices.tsx`, `CustomerLedger.tsx` |
| Form / payment / statement | `CustomerFormModal.tsx`, `CustomerPaymentModal.tsx` / `CustomerBalanceConfirmation.tsx` → `ClearBalanceModal`, `CustomerStatementPreview.tsx` |
| Domain | `customerDirectory.ts`, `balanceSettlement.ts`, `ClearBalanceModal.tsx` |

## Layout (design match)

1. Customers / Suppliers `AxizTabs`
2. Header — title + description
3. KPI row — Receivables (dark), Overdue (accent), Wholesale accounts (light; gated by `b2b_credit`)
4. Toolbar — search, Filters drawer, Send statements, New customer
5. DataTable — selected row uses primary inset highlight
6. Right details panel — identity, Clear balance (settlement), financial summary cards with icons, open invoices, ledger

## API reuse

| Action | Endpoint / path |
|---|---|
| List | `GET /api/v1/customers` |
| Statement | `GET /api/v1/customers/{id}/statement` |
| Create/update | `POST` / `PATCH /api/v1/customers` |
| Clear balance | Tauri `settle_customer_balance` or `POST …/payments` |
| Send statements | `POST /api/v1/customers/statements/send` |

Clear Balance is **not** a ledger wipe — it records an authorized payment/settlement via `ClearBalanceModal`.

## KPI integrity

Receivables / overdue / wholesale counts use `customerDirectoryStats` on the loaded directory with type/active filters — **not** the search-narrowed table slice.

Wholesale KPI card shows only when `Capability.B2bCredit` is enabled; otherwise a customer-profiles card is shown.

## Profile notes

- Sidebar Customers remains F&B (`audience: "fnb"`) + `customers:manage`.
- Wholesale columns/terms/credit show only for `WHOLESALE` rows.
- No business-type selector; no invented risk/aging UI on POS.

## Test evidence

| Check | Result |
|---|---|
| `customers` + directory + settlement + ClearBalance tests | **13 passed** |
| `pnpm exec tsc -p tsconfig.json --noEmit` (desktop) | **Passed** (exit 0) |

```bash
cd apps/desktop && pnpm exec vitest run src/features/restaurant/customers/customers.test.tsx src/features/restaurant/customerDirectory.test.ts src/features/restaurant/balanceSettlement.test.ts src/features/restaurant/ClearBalanceModal.test.tsx --reporter=dot
cd apps/desktop && pnpm exec tsc -p tsconfig.json --noEmit
```

## Limitations

- No separate Customers statement PDF viewer on POS  
- Portfolio risk / credit-hold / adjustments APIs not wired on this page  
- Suppliers tab kept functional; not a full suppliers redesign  
- Offline directory still requires live API for list/statement  
- No production deploy  
