# Checkout Touch-First Redesign (Screen 01)

Status: **PASSED WITH LIMITATIONS**

Route: register `view === "checkout"` · Panel tree: `CheckoutPage` → product workspace + `CheckoutSidebar`

## Scope

Bring POS checkout closer to the AxizPOS Screen 01 mock for touchscreens, while preserving pricing, VAT, tenders, kitchen, offline SQLite sales, and APIs.

## Visual parity (vs mock)

| Area | Implementation |
|---|---|
| Header customer search | Pill `h-11` field; taller header (`h-14`) when leading search is present |
| Order types | `min-h-14` Dine-in / Takeaway / Delivery with selected orange border / fill |
| Product search | Touch `h-12` pill search + barcode scan button + grid/list toggle |
| Categories | `min-h-11` pill chips |
| Menu product cards | Photo with Info overlay; name / category / price chip; solid primary circular Add |
| Stock product cards | Same solid Add + Branch stock footer |
| Current Sale | Title + count + clear trash; thumbs; circular ±; stacked Subtotal / Tax / Total |
| Payment | Icon tenders; cash received; emerald Change box; Exact / quick cash `min-h-11` |
| Footer | Open Drawer / Recall / Send to Kitchen + full-width Pay with amount and chevron |

## Ownership

| Concern | Owner | Notes |
|---|---|---|
| Theme / density / show images | Register-local | Cart thumbs respect `showImages` |
| Catalogue grid/list | Per cashier | `cataloguePreference` |
| Order types / kitchen / portions | FnB only | Gated by `foodAndBeverage` |
| Stock Add + Branch stock | Non-menu profiles | Grocery / electronics / fashion |
| Clear sale | Local cart | `dispatch({ type: "clear" })` |

## Register sidenav (brand chrome)

[`SidebarNav.tsx`](../../apps/desktop/src/components/shell/SidebarNav.tsx) matches the AxizPOS dark rail mock:

- Always **navy** `#0D1B2A` (does not follow light/dark workspace theme)
- White `BrandLogo` (`tone="dark"`)
- Active page: solid `primary` orange + white label/icon + soft shadow
- Idle: white/80; disabled tools: white/35
- Section labels muted white; cashier card on white/5

## Explicit omissions

- No pricing / VAT / tender / allocation / offline queue / invoice / kitchen API changes
- Laundry still uses LaundryWorkspace, not this checkout
- Production deploy not performed
- New live zoom screenshots not captured this pass; prior evidence under [`docs/ui-ux/zoom-evidence`](../ui-ux/zoom-evidence)

## Test evidence

| Check | Result |
|---|---|
| ProductCard / catalog profile / SaleSummary / catalogue view / CategoryScroller / HeaderBar | **25 passed** (6 files) |
| `pnpm exec tsc -p tsconfig.json --noEmit` | **Passed** (exit 0) |
| API / Rust | Unchanged |

```bash
cd apps/desktop
pnpm exec vitest run src/features/checkout/ProductCard.test.tsx src/features/checkout/SaleSummary.test.tsx src/features/checkout/catalogProfileAcceptance.test.tsx src/features/checkout/catalogueView.test.tsx src/features/checkout/CategoryScroller.test.ts src/components/shell/screenToggle.test.tsx --reporter=dot
pnpm exec tsc -p tsconfig.json --noEmit
```
