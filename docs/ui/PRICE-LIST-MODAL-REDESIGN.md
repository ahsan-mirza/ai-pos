# Price List Modal Redesign (business-type scoped)

Status: **PASSED WITH LIMITATIONS**

Modal: Inventory → Price Lists → **New / Edit Price List** (`apps/desktop`)

## Scope

Guided four-step create/edit modal for price lists. Uses the active Business Pro tenant profile as a **read-only badge and tip set**. Canonical `/api/v1/price-lists` fields only.

**Not changed:** tenant business type, pricing resolver, historical sales, other Inventory tabs, production deploy.

## Component map

| Component | Path |
|---|---|
| `PriceListFormModal` | `priceLists/PriceListFormModal.tsx` (orchestrator) |
| `PriceListModalShell` | `priceLists/modal/PriceListModalShell.tsx` |
| `PriceListHeader` | `priceLists/modal/PriceListHeader.tsx` |
| `BusinessProfileBadge` | `priceLists/modal/BusinessProfileBadge.tsx` |
| `PriceListStepNavigation` | `priceLists/modal/PriceListStepNavigation.tsx` |
| `PriceListDetailsForm` | `priceLists/modal/PriceListDetailsForm.tsx` |
| `PriceListScopeSelector` | `priceLists/modal/PriceListScopeSelector.tsx` |
| `PriceListValidityEditor` | `priceLists/modal/PriceListValidityEditor.tsx` |
| `PriceListPriorityField` | `priceLists/modal/PriceListPriorityField.tsx` |
| `ProfilePricingOptions` | `priceLists/modal/ProfilePricingOptions.tsx` |
| `PriceListItemsStep` | `priceLists/modal/PriceListItemsStep.tsx` |
| `PriceListSummary` | `priceLists/modal/PriceListSummary.tsx` |
| `PriceListReview` | `priceLists/modal/PriceListReview.tsx` |
| `PriceListModalFooter` | `priceLists/modal/PriceListModalFooter.tsx` |
| Profile guidance | `priceLists/modal/priceListProfile.ts` |

## Canonical fields (saved)

`name`, `scope`, `scope_id`, `valid_from`, `valid_to`, `priority`, `is_active`, plus `PUT …/items` lines (`price_cents` **or** `discount_bps`, `min_qty`).

## Design → API mapping

| Design | Implementation |
|---|---|
| Code / description | **Not in API** — omitted |
| Price list type “Promotion” | Scope on Applicability (`PRICE_LIST_SCOPE_LABELS`) |
| Recurring schedule | **Not in API** — date range only; copy explains limitation |
| Business type cards / switcher | **Forbidden** — single read-only badge for active profile |
| Profile tips / features | From `profilePriceListGuidance(profile)` only |

Unknown profile → safe banner; no multi-profile field dump.

## Steps

1. **Details** — name, priority, validity, active + profile tips  
2. **Applicability** — scope + target (preferred order per profile)  
3. **Items & Pricing** — product assignment, fixed/%, preview; min qty when profile supports  
4. **Review** — confirm then save (create/update + optional `putItems`)

Live summary panel; sticky footer; data preserved across steps. `requestCatalogueSync` remains on the panel after save.

## Ownership

| Concern | Owner |
|---|---|
| List CRUD / items | Canonical `/api/v1/price-lists` |
| Business type | Business Pro tenant profile (read-only here) |
| Checkout resolution | Existing price resolver (unchanged) |

## Test evidence

| Check | Result |
|---|---|
| Desktop Vitest (`src/features/inventory/priceLists`) | **13 passed** |
| Desktop `tsc --noEmit` | **Passed** |
| API `test_price_lists.py` | **5 passed** |
| Production deploy | Not performed |

### Commands

```bash
cd apps/desktop
pnpm exec vitest run src/features/inventory/priceLists
pnpm exec tsc -p tsconfig.json --noEmit

cd ../api
pnpm test -- tests/test_price_lists.py -q --tb=line
```
