# Product Create/Edit Modal Redesign

Status: **PASSED WITH LIMITATIONS**

Surfaces: Desktop POS (`apps/desktop`) · Business Pro (`apps/web`)

## Scope

Redesign the **New menu item / Edit product** modal to the structured shell (sticky header/footer, left section rail, scrollable form, live summary) while preserving existing fields, validation, APIs and profile gating. Shared chrome lives in `@ai-pos/ui`; app-specific field editors stay in each app.

## Component ownership

| Component | Path |
|---|---|
| `ProductModalShell` | `packages/ui/src/productModal/ProductModalShell.tsx` |
| `ProductModalHeader` | `packages/ui/src/productModal/ProductModalHeader.tsx` |
| `ProductSectionNavigation` | `packages/ui/src/productModal/ProductSectionNavigation.tsx` |
| `ProductLiveSummary` | `packages/ui/src/productModal/ProductLiveSummary.tsx` |
| `ProductModalFooter` | `packages/ui/src/productModal/ProductModalFooter.tsx` |
| `ProductValidationSummary` | `packages/ui/src/productModal/ProductValidationSummary.tsx` |
| `ProductFormSection` | `packages/ui/src/productModal/ProductFormSection.tsx` |
| Section status helper | `packages/ui/src/productModal/sectionStatus.ts` |
| POS form host | `apps/desktop/src/features/inventory/productForm.tsx` (`ProductDrawer`) |
| Business Pro form host | `apps/web/src/features/inventory/ProductFormModal.tsx` |
| Named re-exports | `apps/desktop/.../productModal`, `apps/web/.../productModal` |

## Layout

1. Sticky header — title, subtitle, Draft/Active chip, close  
2. Horizontal section nav on narrow screens; vertical rail from `lg`  
3. Single primary scroll body with compact section cards  
4. Live summary column from `xl` (collapsible panel on smaller screens)  
5. Sticky footer — Cancel + Create product / Save changes  

Sections (from shared `productFormSections`): Photos → Catalog → Specifications → Product → Pricing & Portions → Recipe → Stock (menu profiles). Retail omits Pricing & Recipe.

## Behaviour preserved

- Shared `ProductFormState` / `validateProductForm` / create-update payloads on POS  
- Business Pro save path, uniqueness checks, portion mode toggle, delete confirm  
- Photo JPEG/PNG/WebP rules; compact dropzone  
- Profile gates: restaurant/cafe SKU hidden, F&B portions/recipe, pharmacy, fashion matrix, weighed/serial  
- Unsaved-change confirm on close  
- Modal stays open when the API rejects  
- No production deploy; no second product ledger  

## Synchronization

Business Pro remains authoritative for catalogue writes. POS continues to use existing inventory APIs and catalogue sync after save. Product / portion IDs and revision handling are unchanged.

## Test evidence

| Check | Result |
|---|---|
| `@ai-pos/ui` product modal chrome Vitest | **3 passed** |
| Desktop `productPayload` + `menuEntry` | **13 passed** |
| Web `menuSkuForm` + portion tests | **18 passed** |
| `pnpm exec tsc -p tsconfig.json --noEmit` (desktop + web) | **Passed** (exit 0) |

```bash
cd packages/ui && pnpm exec vitest run src/productModal/ProductModalShell.test.tsx --reporter=dot
cd apps/desktop && pnpm exec vitest run src/features/inventory/productPayload.test.ts src/features/inventory/menuEntry.test.ts --reporter=dot
cd apps/web && pnpm exec vitest run src/features/inventory/menuSkuForm.test.ts src/features/inventory/portionPricing.test.ts src/features/inventory/PricingPortionsFields.test.tsx --reporter=dot
cd apps/desktop && pnpm exec tsc -p tsconfig.json --noEmit
cd apps/web && pnpm exec tsc -p tsconfig.json --noEmit
```

## Limitations

- Full create/edit E2E and offline persistence matrix not re-run in this pass  
- Live summary image uses pending upload preview only (saved gallery cover not hydrated into the summary yet)  
- Business Pro form state remains multi-`useState` (not yet migrated onto a single `ProductFormState` object); validation rules and APIs are unchanged  
