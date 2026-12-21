# Record Expense Modal Redesign

Status: **PASSED**

Surface: register Expenses → **Record expense** (`ExpenseFormModal`)

## Scope

Redesigned the desktop **Record an Expense** modal to match the generated visual reference: compact white shell with sticky header/footer, four soft-orange section bands (Details, Amount & Tax, Payment Method, Reference & Attachment), icon fields, searchable category/supplier selectors, dynamic VAT from Business Pro tax policy, and touch-friendly payment chips.

**Preserved:** `POST /api/v1/expenses`, category/supplier list + create endpoints, `includedVatCents` / `rateBpsFor` half-up VAT math, tax invoice + TRN recoverability rules, petty-cash / bank / card payment sources, bill compression + upload, offline SQLite drafts via `saveLocalExpense`, field-level validation and server error mapping.

**Not changed:** Expenses list page, petty-cash ledger/top-up/count dialogs, void dialog, historical expenses, Business Pro web expense form, tax policy backend, production deploy.

## Component map

| Component | Path |
|---|---|
| `ExpenseFormModal` | [`apps/desktop/src/features/expenses/recordExpense/ExpenseFormModal.tsx`](../../apps/desktop/src/features/expenses/recordExpense/ExpenseFormModal.tsx) |
| `ExpenseModalShell` | [`apps/desktop/src/features/expenses/recordExpense/ExpenseModalShell.tsx`](../../apps/desktop/src/features/expenses/recordExpense/ExpenseModalShell.tsx) |
| `ExpenseModalHeader` | [`apps/desktop/src/features/expenses/recordExpense/ExpenseModalHeader.tsx`](../../apps/desktop/src/features/expenses/recordExpense/ExpenseModalHeader.tsx) |
| `ExpenseFormSection` | [`apps/desktop/src/features/expenses/recordExpense/ExpenseFormSection.tsx`](../../apps/desktop/src/features/expenses/recordExpense/ExpenseFormSection.tsx) |
| `ExpenseDetailsSection` | [`apps/desktop/src/features/expenses/recordExpense/ExpenseDetailsSection.tsx`](../../apps/desktop/src/features/expenses/recordExpense/ExpenseDetailsSection.tsx) |
| `ExpenseCategorySelector` | [`apps/desktop/src/features/expenses/recordExpense/ExpenseCategorySelector.tsx`](../../apps/desktop/src/features/expenses/recordExpense/ExpenseCategorySelector.tsx) |
| `ExpenseDateField` | [`apps/desktop/src/features/expenses/recordExpense/ExpenseDateField.tsx`](../../apps/desktop/src/features/expenses/recordExpense/ExpenseDateField.tsx) |
| `ExpenseSupplierSelector` | [`apps/desktop/src/features/expenses/recordExpense/ExpenseSupplierSelector.tsx`](../../apps/desktop/src/features/expenses/recordExpense/ExpenseSupplierSelector.tsx) |
| `ExpenseAmountSection` | [`apps/desktop/src/features/expenses/recordExpense/ExpenseAmountSection.tsx`](../../apps/desktop/src/features/expenses/recordExpense/ExpenseAmountSection.tsx) |
| `ExpenseAmountField` | [`apps/desktop/src/features/expenses/recordExpense/ExpenseAmountField.tsx`](../../apps/desktop/src/features/expenses/recordExpense/ExpenseAmountField.tsx) |
| `ExpenseTaxSelector` | [`apps/desktop/src/features/expenses/recordExpense/ExpenseTaxSelector.tsx`](../../apps/desktop/src/features/expenses/recordExpense/ExpenseTaxSelector.tsx) |
| `ExpenseTaxSummary` | [`apps/desktop/src/features/expenses/recordExpense/ExpenseTaxSummary.tsx`](../../apps/desktop/src/features/expenses/recordExpense/ExpenseTaxSummary.tsx) |
| `ExpensePaymentMethodSelector` | [`apps/desktop/src/features/expenses/recordExpense/ExpensePaymentMethodSelector.tsx`](../../apps/desktop/src/features/expenses/recordExpense/ExpensePaymentMethodSelector.tsx) |
| `ExpenseReferenceField` | [`apps/desktop/src/features/expenses/recordExpense/ExpenseReferenceField.tsx`](../../apps/desktop/src/features/expenses/recordExpense/ExpenseReferenceField.tsx) |
| `ExpenseAttachmentUploader` | [`apps/desktop/src/features/expenses/recordExpense/ExpenseAttachmentUploader.tsx`](../../apps/desktop/src/features/expenses/recordExpense/ExpenseAttachmentUploader.tsx) |
| `ExpenseReferenceSection` | [`apps/desktop/src/features/expenses/recordExpense/ExpenseReferenceSection.tsx`](../../apps/desktop/src/features/expenses/recordExpense/ExpenseReferenceSection.tsx) |
| `ExpenseValidationSummary` | [`apps/desktop/src/features/expenses/recordExpense/ExpenseValidationSummary.tsx`](../../apps/desktop/src/features/expenses/recordExpense/ExpenseValidationSummary.tsx) |
| `ExpenseModalFooter` | [`apps/desktop/src/features/expenses/recordExpense/ExpenseModalFooter.tsx`](../../apps/desktop/src/features/expenses/recordExpense/ExpenseModalFooter.tsx) |
| Public re-export | [`apps/desktop/src/features/expenses/expenseDialogs.tsx`](../../apps/desktop/src/features/expenses/expenseDialogs.tsx) |

Shared reuse: `AxizDatePicker`, `businessTax()` / `businessCurrency()`, `expenseForm` validators, `prepareBill`, `retailCall`, existing `Field`-style patterns with rem touch targets (`h-11`).

## Layout

- Rounded white dialog (`max-w-2xl`, `max-h-[min(92vh,52rem)]`)
- Sticky header (receipt icon + title + close) and sticky footer (Cancel / Record Expense)
- One vertical scroll region for the four sections
- Two-column rows on `sm+` for category/date, paid-to/amount, tax/VAT summary, reference/attachment
- Stacked single column on narrow viewports
- Soft primary/orange section bands matching AxizPOS branding

## Tax calculation and recoverability

| Rule | Implementation |
|---|---|
| Rate source | `businessTax().standard_rate_bps` from Business Pro settings — **not** hardcoded 5% |
| Inclusive split | `includedVatCents` + `rateBpsFor` (same half-up as API) |
| Treatments | STANDARD / ZERO / EXEMPT only (existing backend contract) |
| Incomplete amount | VAT summary shows **Unavailable** instead of inventing `0.00` |
| Recoverable | Only when tax is enforced, invoice checkbox is on, and included VAT &gt; 0; TRN required when invoice claimed |

## Payment sources

| Source | Behaviour |
|---|---|
| Petty cash | Shows live register balance; shortfall returns `petty_cash_short` and highlights the control |
| Bank / Card | Existing API `paid_from`; optional reference field |
| Frontend | Never decrements balances locally; server is authoritative |

## Attachments

- Drag/drop + browse; JPG / PNG / WebP
- Client validation + compression via `prepareBill` before POST
- Preview, replace, remove; errors mapped from `unsupported_file` / `file_too_large` / etc.

## Business Pro synchronization

| Direction | Evidence |
|---|---|
| Pro → POS | Categories `GET /api/v1/expenses/categories`, suppliers `GET /api/v1/expenses/suppliers`, tax via `businessTax()` |
| POS → Pro | `POST /api/v1/expenses` with category_id, supplier_id, tax snapshot, bill payload |
| Offline | SQLite draft via `saveLocalExpense`; not marked posted until server ack on sync |

Categories and suppliers are tenant-configured lists from the API — no profile seed of example grocery/restaurant categories in the modal.

## Screenshots / reference

Visual reference used for this redesign:

![Record expense modal reference](./assets/expense-record-modal-reference.jpg)

## Test evidence

| Check | Result |
|---|---|
| Desktop Vitest (`recordExpense` + `expenseForm`) | **6 passed** |
| `pnpm exec tsc -p apps/desktop/tsconfig.json --noEmit` | **clean** (run with this change set) |
| Dynamic VAT label (non-5% rate) | covered |
| Unavailable VAT summary | covered |
| Modal shell / sections / petty-cash chip | covered |

## Remaining limitations

- Business Pro web `ExpenseModal` was **not** restyled in this change (desktop-only per prompt).
- Creating a new expense category still requires an online API; offline registers cannot invent categories.
- Recoverable VAT eligibility remains the existing invoice + TRN + enforced-tax rules; no new tax engine was added.
