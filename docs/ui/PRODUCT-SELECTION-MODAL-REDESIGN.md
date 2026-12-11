# Product Selection Modal Redesign

Status: **PASSED**

Route: register checkout / orders → `QuantityModal` (portion + quantity before add/update)

## Scope

Touch-first redesign of the product portion/quantity modal in `apps/desktop` to match the AxizPOS product-selection design reference.

**Changed (UI only):**

- Reusable building blocks under [`productSelection/`](../../apps/desktop/src/features/checkout/productSelection/)
- Assembled modal in [`QuantityModal.tsx`](../../apps/desktop/src/features/checkout/QuantityModal.tsx)
- Shared sell-quantity helpers moved to [`sellQuantity.ts`](../../apps/desktop/src/features/checkout/sellQuantity.ts); [`QuantityField`](../../apps/desktop/src/features/checkout/QuantityField.tsx) now wraps `QuantityStepper`

**Not changed:** pricing math, tax, cart dispatch, modifiers (`PriceOptionModal` / `ModifierPickerModal`), availability rules, checkout APIs, or production deploy.

## Components

| Component | Role |
|---|---|
| `ProductModalHeader` | Thumb, name, category, instruction copy, close (48px+ target) |
| `PortionOptionCard` | Portion name, price, radio/check indicator, orange selected state |
| `PortionSelector` | Required badge + responsive 1→2 column portion grid |
| `QuantityStepper` | Cube label, − / numeric / + with `min-h` 3.5rem controls |
| `PriceSummary` | Unit price, quantity, total on primary-tinted panel |
| `ModalActionBar` | Cancel + Add to Sale (primary, with plus affordance) |

## Behaviour preserved

| Rule | Result |
|---|---|
| Active portions only | Inactive options omitted via `activePriceOptions` |
| No preselect when multiple portions | `selectedId` starts null unless editing |
| Portion required | Required badge + “No portion selected”; Add disabled |
| Selected portion price | Unit/total update from `selected.price_cents` |
| Single-price / one active option | Selector hidden; shelf `product.price_cents` used |
| Default quantity 1 | `initialQuantity` default |
| Qty ≥ 1 | `parseSellQuantity`; minus disabled at 1 |
| Duplicate submit guard | `claimSubmit` / `releaseSubmit` |
| Cancel / Close | `onClose` only; cart untouched until confirm returns true |
| Cart add/update | Existing `onConfirm` → checkout `dispatch` unchanged |

## Responsive / zoom

- Narrow: bottom-aligned full-height sheet (`items-end`, `max-h-[100dvh]`, top radii)
- `sm+`: centered compact card (`sm:items-center`, `sm:max-h-[92dvh]`, `max-w-md`)
- Portion cards: `grid-cols-1` → `min-[22rem]:grid-cols-2`
- Sizes use rem / `--pos-*` tokens; controls ≥ 3rem / 3.5rem (48px+ at 100%)
- `overflow-x-hidden` on the scroll body; `min-w-0` on the dialog

Live zoom screenshots were not re-captured in this pass. Existing zoom evidence remains under [`docs/ui-ux/zoom-evidence`](../ui-ux/zoom-evidence). Rust zoom level tests still accept only 100 / 125 / 150 / 200.

## Test evidence

| Check | Result |
|---|---|
| Building blocks (header, portion card/selector, stepper, summary, actions) | Covered in `quantityModal.test.tsx` |
| No selection / each portion visible / edit preselect | Passed |
| Single-price + inactive portion filter | Passed |
| Quantity boundaries + line total helpers | Passed |
| Duplicate submit claim | Passed |
| Responsive class markers (sheet vs centered) | Passed |
| Desktop Vitest (quantity + price option + cart suite) | **44 passed** (4 files) |
| `pnpm exec tsc -p tsconfig.json --noEmit` (`apps/desktop`) | **Passed** (exit 0) |
| Rust `menu` filter (`cargo test … menu`) | **2 passed** (product load + priced option retry) |
| Rust `zoom` filter | **2 passed** |
| Production deploy | Not performed |

### Commands

```bash
cd apps/desktop
pnpm exec vitest run src/features/checkout/quantityModal.test.tsx src/features/checkout/priceOptionModal.test.tsx src/features/checkout/priceOption.test.ts src/features/checkout/cart.test.ts --reporter=dot
pnpm exec tsc -p tsconfig.json --noEmit

# from repo root
cargo test --manifest-path apps/desktop/src-tauri/Cargo.toml menu
cargo test --manifest-path apps/desktop/src-tauri/Cargo.toml zoom
```

## Explicit omissions

- Redesigning `PriceOptionModal` / modifier / combo builders (modifiers stay on those flows)
- Changing cart, tax, or tender business logic
- Production deploy
