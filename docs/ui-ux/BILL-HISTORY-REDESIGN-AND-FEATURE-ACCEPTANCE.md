# Bill History redesign

Date: 28-11-2026

Status: **PASSED WITH LIMITATIONS**. Nothing was deployed.

The register Bill History page uses the existing shell. The sidebar, its role rules, and the bottom status bar are unchanged. The page fills the workspace between them.

## Layout

- Title, short description, Refresh, and New Sale. New Sale opens Checkout.
- Four cards for the date window: bill count, saved sales total, returns, and cancelled bills.
- Search stays visible. Date, status, payment, and channel sit beside it.
- Outstanding balance and sync open in the shared filter drawer.
- The shared DataTable lists invoice, date, customer, total, payment, and status, with selection, sorting, pagination, and one row menu.
- The selected bill opens in the detail panel: items, payment, tax, and activity. On a narrow window the panel stacks under the table.

## Saved bills

Amounts come from the stored sale. The screen does not read the current product price or the current tax rate. The VAT caption is the rate implied by the tax and subtotal already stored on that bill. A register copy is shown only when that invoice is not on the server yet, so an offline sale stays visible and disappears from the local-only list after the server copy arrives.

The list is still the latest 200 server sales, plus this register's shift copies. It is not a full-tenant archive.

## Actions

| Action | Behaviour |
| --- | --- |
| Print Invoice | Opens the saved invoice PDF on the register. A bill that has not synced yet is reprinted as a receipt instead. |
| Reprint | Prints a duplicate slip from the saved lines and tenders. The drawer is not opened and no new sale is created. |
| Reprint each payment | Shown when the bill has more than one tender. Each slip names one saved tender and says it is not a second invoice. |
| Email | Opens a mail draft with the saved lines and total. |
| Share | Uses the device share sheet, or copies the invoice text. |
| Export | Downloads the selected rows as CSV. |
| Return | Opens the existing return screen for that invoice when the cashier has `pos:refund` and the bill is not already returned or cancelled. Partial returns stay in that screen. |
| Cancel | Same permission. A reason is required, then the existing return screen finishes the reversal. There is no separate void API for a completed bill. |
| Customer credit | Opens Customers and loads that customer's statement when the bill has a customer and the cashier has `customers:manage`. |
| New Sale | Opens Checkout. |

## Limits

- Native window click-through and 125–200% zoom were not run in the installed app. The layout uses rem sizes, `min-w-0`, and a table that scrolls inside its own card.
- Sale records do not include a phone number, a dine-in channel, or a cashier name other than the id. The channel filter is Sales or Wholesale. The cashier name is shown only when the saved cashier id is the person signed in.
- Cancellation does not write a void by itself. It requires a reason and continues in the return flow so stock and money stay on the existing path.

## Tests

- `apps/desktop` `billHistory.test.ts`: saved prices, VAT from the stored tax, status mapping, filters, KPI date window, and server-plus-unsynced merge.
