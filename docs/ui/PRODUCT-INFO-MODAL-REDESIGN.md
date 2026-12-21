# Product Information Modal Redesign

Status: **PASSED**

Surface: register Checkout catalogue → product **Info** control (`ProductDetailsModal` / `ProductInfoModal`)

## Scope

Redesigned the desktop **Product Information** modal to match the generated visual reference: compact white shell, product identity header with image and status badges, two-column icon field cards, barcode copy action, tinted inventory summary, and read-only footer.

**Preserved:** canonical `ProductUpsert` values, currency / tax formatting, portion floor pricing via `fromPriceCents`, branch availability fetch, permission-gated cost and recipe, variants / modifiers / combos / specifications sections, Escape + backdrop close, no order mutation.

**Not changed:** checkout cart, product create/edit, pricing editors, inventory write paths, Business Pro product forms, production deploy.

## Component map

| Component | Path |
|---|---|
| `ProductInfoModal` | [`apps/desktop/src/features/checkout/productInfo/ProductInfoModal.tsx`](../../apps/desktop/src/features/checkout/productInfo/ProductInfoModal.tsx) |
| `ProductInfoHeader` | [`apps/desktop/src/features/checkout/productInfo/ProductInfoHeader.tsx`](../../apps/desktop/src/features/checkout/productInfo/ProductInfoHeader.tsx) |
| `ProductStatusBadges` | [`apps/desktop/src/features/checkout/productInfo/ProductStatusBadges.tsx`](../../apps/desktop/src/features/checkout/productInfo/ProductStatusBadges.tsx) |
| `ProductInfoGrid` | [`apps/desktop/src/features/checkout/productInfo/ProductInfoGrid.tsx`](../../apps/desktop/src/features/checkout/productInfo/ProductInfoGrid.tsx) |
| `ProductInfoField` | [`apps/desktop/src/features/checkout/productInfo/ProductInfoField.tsx`](../../apps/desktop/src/features/checkout/productInfo/ProductInfoField.tsx) |
| `ProductBarcodeField` | [`apps/desktop/src/features/checkout/productInfo/ProductBarcodeField.tsx`](../../apps/desktop/src/features/checkout/productInfo/ProductBarcodeField.tsx) |
| `ProductInventorySummary` | [`apps/desktop/src/features/checkout/productInfo/ProductInventorySummary.tsx`](../../apps/desktop/src/features/checkout/productInfo/ProductInventorySummary.tsx) |
| `ProductInfoFooter` | [`apps/desktop/src/features/checkout/productInfo/ProductInfoFooter.tsx`](../../apps/desktop/src/features/checkout/productInfo/ProductInfoFooter.tsx) |
| Field helpers | [`apps/desktop/src/features/checkout/productInfo/productInfoFields.ts`](../../apps/desktop/src/features/checkout/productInfo/productInfoFields.ts) |
| Labels | [`apps/desktop/src/features/checkout/productInfo/productInfoLabels.ts`](../../apps/desktop/src/features/checkout/productInfo/productInfoLabels.ts) |
| Public alias | [`apps/desktop/src/features/checkout/ProductDetailsModal.tsx`](../../apps/desktop/src/features/checkout/ProductDetailsModal.tsx) |

Shared reuse: `ProductPhoto`, `formatMoney` / `formatWeight` / `fromPriceCents`, `stockTone` / `stockUnit`, `useCapabilities` (Business Pro tenant profile), existing `modal-backdrop` / `modal-card` shell classes.

## Layout

- Compact dialog (`max-w-xl`, rem padding)
- Header: square image, category pill, `line-clamp-2` product name (full name in `title`), status badges, 44px close control
- Responsive info grid: 2 columns from `sm`, stacked on narrow viewports
- Icon cards with primary/10 orange wells
- Sky-tinted inventory banner
- Footer: “This view does not change the order.”
- Touch targets ≥ `h-11` (2.75rem) on close and barcode copy

## Profile-specific fields

Resolved from the register’s authoritative Business Pro profile via `useCapabilities().profile`. Only relevant fields are shown.

| Profile | Extra / notable fields |
|---|---|
| Restaurant / Cafe / Quick Service | Type (made to order…), unit, tax, inclusive flag; inventory often N/A |
| Grocery | PLU, weighed unit (`/kg`), stock summary when tracked |
| Electronics | Brand, model, IMEI/serial tracking when serialized |
| Fashion | Season, collection, material, fit, gender when set |
| Wholesale & Retail | Min. order, pack sizes; permission-gated cost |
| Laundry | Service type |
| All | Missing barcode → `Not available`; missing tax → `Not configured` |

Cost remains gated by `Permission.InventoryAdjustStock` and is omitted on menu profiles. Recipe remains gated by `Permission.PortalInventoryManage`.

## Behaviour

| Rule | Result |
|---|---|
| Read-only | No cart, stock, or product writes |
| Prices | Display saved `price_cents` / portion floor / variant range only |
| Barcode copy | Copies the canonical `product.barcode` via clipboard API |
| Offline | Uses catalogue stock; shows “Last synchronized stock” when live fetch is unavailable |
| Close | Escape, backdrop click, and header close control |
| Keyboard | Close control focusable; dialog labelled by product title |

## Screenshots / reference

Visual reference used for this redesign:

![Product information modal reference](./assets/product-info-modal-reference.jpg)

## Test evidence

| Check | Result |
|---|---|
| Desktop Vitest (`productInfo`) | **12 passed** |
| `pnpm exec tsc -p tsconfig.json --noEmit` (`apps/desktop`) | **Passed** |
| Production deploy | Not performed |

### Commands

```bash
cd apps/desktop
pnpm exec vitest run src/features/checkout/productInfo --reporter=dot
pnpm exec tsc -p tsconfig.json --noEmit
```

### Coverage notes

- Restaurant field set, missing barcode / tax labels
- Electronics brand / model / serial fields
- Grocery PLU + weighed price
- Fashion attributes excluded on non-fashion profiles
- Portion floor + variant price range formatting
- Permission-shaped cost omission on menu profiles
- Modal shell markers, long-name clamp, inactive badge, barcode copy affordance, footer copy
