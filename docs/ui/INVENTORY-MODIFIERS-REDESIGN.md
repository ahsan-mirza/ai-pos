# Inventory Modifiers Redesign (Screen 02.9)

Status: **PASSED WITH LIMITATIONS**

Route: register `view === "inventory"` · Tab id: `modifiers`

## Scope

Touch-first redesign of **Inventory & Stock → Modifiers** in `apps/desktop` to match Menu Items / Categories / Brands structure and the Screen 02.9 reference, with Business Pro (`apps/web` Modifiers page + `/api/v1/menu/modifier-groups*`) as the functional source of truth.

**Changed (this tab only):**

- New building blocks under [`apps/desktop/src/features/inventory/modifiers/`](../../apps/desktop/src/features/inventory/modifiers/)
- [`ModifiersPanel`](../../apps/desktop/src/features/inventory/panels.tsx) exported and wired from [`InventoryPage`](../../apps/desktop/src/features/inventory/InventoryPage.tsx)
- Food-profile tab gated by `Capability.MenuModifiers` in [`tabs.ts`](../../apps/desktop/src/features/inventory/tabs.ts)
- Desktop retail allowlist for `/api/v1/menu/modifier-groups` and `/api/v1/menu/modifier-templates`
- `inventoryApi` modifier CRUD, duplicate, product assignment, templates

**Not changed:** Other Inventory tabs, shell/sidebar/status bar, historical sales, portion pricing engine, production deploy.

## Component map

| Component | Path |
|---|---|
| `ModifiersPageHeader` | `modifiers/ModifiersPageHeader.tsx` |
| `ModifiersToolbar` | `modifiers/ModifiersToolbar.tsx` |
| `ModifierFilterDrawer` | `modifiers/ModifierFilterDrawer.tsx` (descriptors; UI via shared FilterDrawer) |
| `ModifiersDataTable` | `modifiers/ModifiersDataTable.tsx` |
| `ModifierRow*` | `modifiers/ModifierRow.tsx` |
| `ModifierTypeBadge` | `modifiers/ModifierTypeBadge.tsx` |
| `ModifierStatusBadge` | `modifiers/ModifierStatusBadge.tsx` |
| `ModifierActionsMenu` | `modifiers/ModifierActionsMenu.tsx` |
| `ModifierFormModal` | `modifiers/ModifierFormModal.tsx` |
| `ModifierOptionEditor` | `modifiers/ModifierOptionEditor.tsx` |
| `ModifierPricingEditor` | `modifiers/ModifierPricingEditor.tsx` |
| `ModifierItemAssignment` | `modifiers/ModifierItemAssignment.tsx` |
| `ModifierSelectionRules` | `modifiers/ModifierSelectionRules.tsx` |
| `ModifierDeleteDialog` | `modifiers/ModifierDeleteDialog.tsx` |
| Panel | `modifiers/ModifiersPanel.tsx` |

No duplicate DataTable, FilterDrawer, or RowActionsMenu.

## Behaviour

| Rule | Result |
|---|---|
| Layout | Header + DataTable search/filters + pagination; **no** KPI cards |
| Import/Export | Catalogue workbook via shared `CatalogueWorkbookActions` (same as Business Pro Modifiers) |
| Profile | Verified snapshot required; tab only on restaurant/cafe/quick_service with `menu_modifiers`; fail-closed when unavailable |
| Fields | Name, min/max selection, options + price deltas, active flag, product assignment |
| Type badges | Derived from min/max only (Choice / Add-on / Multi-select) — **no** separate API type, code, or Text type |
| Last updated | Not on `ModifierGroupOut` — column omitted |
| Pricing | Canonical `price_delta_cents`; till uses existing checkout modifier math; portions remain separate |
| Delete | Confirms; uses `?detach=true` when products are linked (Business Pro parity); never cascade-deletes items/recipes/history |
| Sync | `requestCatalogueSync()` after writes; same `/api/v1/menu/modifier-groups*` contracts as Business Pro |
| Offline | Writes online-gated (`manage`); catalogue cache/sync unchanged |

## Profile applicability

| Profile | Modifiers tab / UI |
|---|---|
| restaurant / cafe / quick_service | Yes when `menu_modifiers` is enabled |
| grocery / electronics / fashion / wholesale / laundry / pharmacy | Tab omitted in navigation; panel shows not-applicable if opened |

No business-type selector and no cross-profile field mixing. No invented restaurant modifiers for non-food profiles.

## Ownership & synchronization

Canonical records: menu `modifier_groups` / `@ai-pos/shared-types` `ModifierGroup` + `ModifierGroupInput`. Business Pro `ModifiersPage` and POS Modifiers share the same APIs. Product links use `PUT /api/v1/menu/products/{id}/modifier-groups`. Catalogue sync unchanged. No separate POS modifier database or pricing engine. Historical sale modifier snapshots are not rewritten.

## Screenshots

![Modifiers screen reference](./assets/modifiers-screen-reference.jpg)

Reference includes MOD codes, Text type, and “last updated by”; this implementation follows API capability and omits unsupported fields.

## Test evidence

| Check | Result |
|---|---|
| Desktop Vitest (`modifiers`, `tabs`, `brands`, `units`) | **23 passed** |
| `pnpm exec tsc -p tsconfig.json --noEmit` (`apps/desktop`) | **Passed** |
| Rust `only_retail_paths_pass` | **Passed** (modifier-groups + modifier-templates allowlisted) |
| `pnpm exec tsc -p tsconfig.json --noEmit` (`apps/web`) | **Passed** |
| API pytest (`-k "modifier or menu"`) | **17 passed** |
| Production deploy | Not performed |

### Commands

```bash
cd apps/desktop
pnpm exec vitest run src/features/inventory/modifiers/modifiers.test.tsx src/features/inventory/tabs.test.ts src/features/inventory/brands/brands.test.tsx src/features/inventory/units/units.test.tsx
pnpm exec tsc -p tsconfig.json --noEmit
cargo test --manifest-path src-tauri/Cargo.toml only_retail_paths_pass

cd apps/web
pnpm exec tsc -p tsconfig.json --noEmit

cd apps/api
.venv\Scripts\python.exe -m pytest tests/ -k "modifier or menu" -q
```

## Limitations

- No dedicated modifier Excel sheet — Import/Export uses the shared product catalogue workbook.
- No MOD code, description field, Text type, or last-updated actor on the API schema.
- Template picker UI is available via API (`modifierTemplates` / `createModifierFromTemplate`) but not surfaced as a separate modal in this MVP (Business Pro “Add from template” can be added later without schema changes).
- Sync conflict UI states remain those of the existing catalogue sync pipeline; this screen does not invent a parallel sync status model.
