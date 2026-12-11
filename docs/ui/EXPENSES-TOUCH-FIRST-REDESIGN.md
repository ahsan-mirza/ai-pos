# Expenses Touch-First Redesign (Screen 03.1)

Status: **PASSED WITH LIMITATIONS**

Screen: Register → **Expenses** (`apps/desktop`)

## Scope

Redesigned the Expenses workspace to match the generated layout while preserving the AxizPOS shell (narrow navy rail, top utilities, bottom status bar) and canonical expense / petty-cash APIs.

**Not changed:** other finance screens, tax engine rules, second ledger, production deploy.

## Component map

| Component | Path |
|---|---|
| `ExpensesPage` | `features/expenses/ExpensesPage.tsx` |
| `ExpensesPageHeader` | `features/expenses/ExpensesPageHeader.tsx` |
| `ExpenseMetricCards` / `ExpenseMetricCard` | `features/expenses/ExpenseMetricCards.tsx`, `ExpenseMetricCard.tsx` |
| `ExpensesToolbar` | `features/expenses/ExpensesToolbar.tsx` |
| `ExpenseFilterDrawer` / `expenseTableFilters` | `features/expenses/ExpenseFilterDrawer.tsx` |
| `ExpensesDataTable` | `features/expenses/ExpensesDataTable.tsx` |
| `ExpenseRow` cells | `features/expenses/ExpenseRow.tsx` |
| `ExpenseCategoryBadge` | `features/expenses/ExpenseCategoryBadge.tsx` |
| `ExpensePaymentSourceBadge` | `features/expenses/ExpensePaymentSourceBadge.tsx` |
| `ExpenseActionsMenu` | `features/expenses/ExpenseActionsMenu.tsx` |
| `ExpenseFormModal` | `features/expenses/expenseDialogs.tsx` |
| `ExpenseDetailsDrawer` | `features/expenses/expenseDialogs.tsx` |
| `ExpenseCategoryBreakdown` | `features/expenses/ExpenseCategoryBreakdown.tsx` |
| `PettyCashBook` / `PettyCashActions` | `features/expenses/PettyCashSummaryCard.tsx` |
| `PettyCashTransactionModal` | `features/expenses/expenseDialogs.tsx` |
| Metrics / filters | `features/expenses/expenseMetrics.ts` |

Form internals (category/supplier/tax/attachment/totals) remain inside `ExpenseFormModal` using existing `expenseForm.ts` + `businessTax()` — not invented rates.

## Behaviour

| Area | Result |
|---|---|
| Spent / recoverable VAT | From `ExpenseList.total_cents` / `recoverable_tax_cents` for selected range |
| Petty cash | `GET /expenses/petty-cash/{store}` balance + book entries |
| Table | Shared `DataTable` with search, filter drawer, sort, pagination |
| Record expense | Same `POST /expenses` + offline local queue path |
| Void | `POST /expenses/{id}/void` |
| Top up / count | Existing petty-cash endpoints; count still posts difference via API |
| Categories | Tenant categories from `GET /expenses/categories` (no profile seed) |
| Tax | `businessTax().standard_rate_bps` + invoice/TRN rules |

## Ownership

| Concern | Owner |
|---|---|
| Expense ledger | Canonical expenses API |
| Recoverable VAT | Server tax + tax-invoice flag |
| Petty cash float | Petty-cash book endpoints |
| Offline drafts | Existing Tauri local expense queue |

## Limitations

- Category “donut” is a CSS conic chart of `by_category` totals (not a chart library).
- Petty-cash “float” label uses current balance (API has no separate configured float field).
- Profile-specific category lists are not server-scoped; tenants configure categories themselves.
- Export API is not exposed (no authorized export endpoint on expenses).

## Test evidence

| Check | Result |
|---|---|
| Desktop Vitest (`expenses`) | **6 passed** |
| Desktop `tsc --noEmit` | **Passed** |
| Production deploy | Not performed |

### Commands

```bash
cd apps/desktop
pnpm exec vitest run src/features/expenses
pnpm exec tsc -p tsconfig.json --noEmit
```
