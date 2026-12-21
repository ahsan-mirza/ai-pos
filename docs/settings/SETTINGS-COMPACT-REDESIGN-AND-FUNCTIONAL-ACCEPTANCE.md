# Settings compact redesign and functional acceptance

Overall: **IN PROGRESS** (Screens 01–10, 12–13 complete; Workflows remain)

Date: 09-12-2026

Compact redesign of Settings in `apps/desktop`. Ownership, APIs, and sync contracts stay on the shared `business_settings` record. No production deploy.

| Screen | Scope | Status |
|---|---|---|
| 01 | Settings Overview | PASSED WITH LIMITATIONS |
| 02 | Business Profile | PASSED WITH LIMITATIONS |
| 03 | Finance & Currency | PASSED WITH LIMITATIONS |
| 04 | Tax & Invoicing | PASSED WITH LIMITATIONS |
| 05 | Sales & POS Rules | PASSED WITH LIMITATIONS |
| 06 | Products & Inventory | PASSED WITH LIMITATIONS |
| 07 | Customers & Loyalty | PASSED WITH LIMITATIONS |
| 08 | Export Data | PASSED WITH LIMITATIONS |
| 09 | Staff & Permissions | PASSED WITH LIMITATIONS |
| 10 | Modules & Add-ons | PASSED WITH LIMITATIONS |
| 11 | Workflows & Operations | NOT STARTED |
| 12 | Integrations | PASSED WITH LIMITATIONS |
| 13 | Alerts & Notifications | PASSED WITH LIMITATIONS |
| 14+ | Remaining settings pages | PARTIAL (see below) |
| 18 | Appearance & Language | PASSED WITH LIMITATIONS |
| 21 | Updates | PASSED WITH LIMITATIONS |

## POS edit access (business-wide admin)

Business-wide administrators (`settings:manage` and `store_id === null`, e.g. Super Admin) may edit and save:

- Business profile identity, Finance & currency, Tax & invoicing (existing)
- **Sales & POS rules** via `PUT /api/v1/settings/pos-policy` (POS token + `REGISTER_SCOPES`)
- **Products & inventory** module fields via `PUT /api/v1/settings/modules` (POS token + `REGISTER_SCOPES`)

Branch-scoped users and cashiers still see the read-only snapshot. Capability / entitlement toggles (tables, recipes, modules on/off) remain Business Pro module entitlements and are not flipped from these panels.

## Screen 01 — Settings Overview

Status: **PASSED WITH LIMITATIONS**

### Implemented

- Compact overview header with Settings title, description, branch / activation / register status, and business name + profile badge + module count from runtime data (`activeStore`, `terminal()`, `useCapabilities`, loaded `BusinessSettings`).
- Activation status uses a green / neutral pill (`data-settings-activation`) matching the Screen 01 reference.
- `SettingsSummaryStrip` with Business → Profile → Register → Currency → Tax. Empty values are omitted rather than invented.
- Two navigation sections using shared `SettingsNavigationGrid` / `SettingsNavigationCard` (1 / 2 / 3 columns, rem spacing, `min-h-[4.25rem]` touch targets, chevron actions).
- Card labels aligned to reference casing (`Staff & permissions`, `Modules & add-ons`); route IDs and destinations unchanged.
- Dark settings sidebar kept with `SettingsSidebarSearch`, expandable Business settings / System & register groups, and Overview active highlight.
- Search filters by title and keywords; export / staff / laundry visibility follows `visibleSettings`.

### Evidence

| Check | Result |
|---|---|
| Activation pill + header metadata | `settingsOverview.test.tsx` |
| Summary strip order + empty omission | `settingsOverview.test.tsx` |
| Business / system card IDs and hashes | `settingsOverview.test.tsx` + `settingsRoutes.test.ts` |
| Search keywords + capability gating | `settingsOverview.test.tsx` |
| Desktop Vitest `src/features/settings` | **63 passed** (15 files) |
| `pnpm exec tsc -p tsconfig.json --noEmit` | **Passed** (exit 0) |
| APIs / ownership / sync contracts | Unchanged |
| Production deploy | Not performed |

### Limitations

- Manual zoom screenshots at 100% / 125% / 150% / 200% were not captured; rem sizing and touch-friendly targets are in place.
- Pages beyond the compact redesign screens still use prior section chrome where not yet redesigned.

## Screen 02 — Business Profile

Status: **PASSED WITH LIMITATIONS**

### Implemented

- Shared form primitives: `SettingsSection`, `SettingsFormGrid`, `SettingsField`, `SettingsSelect`, `SettingsStatus`, `SettingsSaveBar`, `SettingsOwnershipBadge`.
- Read-only business type, editable identity via `PUT /api/v1/settings/identity`, read-only store code and module chips.
- No invented operational toggles. Stale revisions refused via `acceptBusinessSettings`.

### Limitations

- TRN editing stays on Tax settings. No Business Pro deep-link (no supported POS portal target).

## Screen 03 — Finance & Currency

Status: **PASSED WITH LIMITATIONS**

### Ownership and sync

| Concern | Contract |
|---|---|
| Canonical record | `business_settings.currency` via `PUT /api/v1/settings/currency` |
| Who may change | Business-wide administrator with Settings manage (same as Business Pro) |
| Exchange rates | `GET /api/v1/settings/exchange-rates` (+ `refresh=true`) and `/convert` |
| Supported list | Server `supported_currencies` (canonical `SUPPORTED_CURRENCIES`) |
| Sync | Accepted POS save updates settings; registers pick up currency on next sync; `acceptBusinessSettings` blocks stale overwrites |
| Historical money | Prices are relabelled only; completed sales / invoices keep original currency and amounts |

### Implemented

- Compact cards using Screen 01/02 primitives plus `SettingsCard` alias and `SettingsSwitch` (available; not used to invent unsupported auto-update).
- Business currency selector with code, name and symbol; confirmation dialog before a business-wide change; Discard / Save bar.
- Exchange rates card: actual provider string, last successful update, live/cached/unavailable/error/loading states, Refresh rates. **No invented provider picker or auto-update toggle.**
- Supported currencies `DataTable` with name, code, rate vs business currency, reference estimate, rate status, and row actions (set primary / estimate convert). Status is rate-feed status, **not** a fabricated activation switch.
- Conversion estimates section: read-only report-currency explanation (reports default to business currency) and inline convert estimate. Estimates are labelled as estimates.
- Offline disables save; permission-denied / provider errors surface as alerts. Header shows branch / activation / register context.

### Evidence

| Check | Result |
|---|---|
| Supported vs unsupported codes | `isSupportedCurrency` + save-enable tests |
| Save only when dirty + permitted | `currencySaveEnabled` |
| Stale settings refused | `acceptBusinessSettings` |
| Rate status / refresh chrome | `ExchangeRateStatus` markup tests |
| Financial preservation messaging | Save bar + confirmation copy |
| Desktop Vitest `src/features/settings` | Covered with Screen 04 suite below |
| `pnpm exec tsc -p tsconfig.json --noEmit` | **Passed** (exit 0) |
| API settings currency tests | **5 passed** (`tests/test_settings.py -k "currency or exchange"`) |

### Limitations / deliberate non-inventions

- Design mock “Auto update” and editable “Rate source” dropdowns are **not** implemented; the API exposes provider metadata and refresh only.
- Design mock per-row ON/OFF currency activation toggles are **not** implemented; every listed code is already a supported currency. Row status shows rate freshness instead.
- No saved “report currency” or “conversion method” preference exists on `business_settings`; the UI explains report defaults and uses live convert estimates.
- “+ Add currency” is not offered; supported currencies come from the server list.

## Screen 04 — Tax & Invoicing

Status: **PASSED WITH LIMITATIONS**

### Ownership and sync

| Concern | Contract |
|---|---|
| Canonical record | Single `business_settings` tax fields via `PUT /api/v1/settings/tax` |
| Who may change | Business-wide administrator with `settings:manage` and `store_id === null` (POS register scope + Business Pro portal) |
| Country profile | Shared `countryTax` / backend `tax_for_country` — verified rates only where known (AE/SA/BH/OM); unknown countries require an entered rate |
| Categories | Fixed profile categories `STANDARD` / `ZERO` / `EXEMPT` (stable IDs). No POS-invented category rows |
| Revision | Optional `expected_revision`; mismatch → `409 stale_settings`. POS always sends the revision it loaded |
| Audit | `settings.tax` with `details.source` `pos` \| `business_pro` and `client_device` `desktop` \| `web` |
| Offline | Save disabled; last accepted local snapshot retained; pending writes are not claimed successful without acknowledgment |
| Stale POS | `acceptBusinessSettings` refuses older entitlement revisions |
| History | Inclusive/exclusive and country changes do not recalculate completed sales or saved product prices |

### Country-profile coverage

| Country | Tax system | Verified rate | Authority |
|---|---|---|---|
| AE | VAT | 5% (500 bps) | FTA |
| SA | VAT | 15% (1500 bps) | ZATCA |
| BH | VAT | 10% | FTA |
| OM | VAT | 5% | FTA |
| PK | Sales tax | unknown (not invented) | FTA label |
| GB / US / other | Tax / Sales tax | unknown (entered by business) | FTA label |

### Business Pro / POS field parity

| Field | POS (`TaxInvoicingPanel`) | Business Pro (`VatSettings`) |
|---|---|---|
| Country | Editable when authorized | Editable |
| Location | Editable when authorized | Editable |
| Registration + TRN/VAT number | Editable when authorized | Editable |
| Prices include tax | Editable when authorized | Editable |
| Standard rate | Editable when authorized (locked during country move until save) | Same |
| Tax authority | Read-only from country | Derived on save |
| Invoice language | Read-only from `storeReceiptLanguage` | Derived from country |
| Categories table | Read-only profile rows | Same categories via engine |
| Rounding | Read-only shared `divHalfUp` description | Shared `lineTax` preview |
| Invoice prefix / next number / filing frequency / Add category | **Not implemented** (not on canonical API) | **Not invented** |

### Bidirectional synchronization evidence

| Direction | Evidence |
|---|---|
| POS → Business Pro | `test_pos_and_portal_update_the_same_tax_settings`: authorized PIN admin `PUT /settings/tax` updates shared record; audit `source=pos`, `client_device=desktop` |
| Business Pro → POS | Same test: portal admin moves country AE→SA; register `GET /settings` sees SA / ZATCA / 15%; audit `source=business_pro` |
| Conflict | Stale POS rewrite without bumping revision → `409 stale_settings` |
| Permissions | Cashier PIN denied `403`; branch-scoped settings manager already covered on identity sibling |
| Idempotent replay | Replaying the same accepted payload does not bump revision |

### Calculation comparisons

| Check | Result |
|---|---|
| Shared fixture `tax-cases.json` vs API `line_tax` | `tests/test_foundations.py -k tax` **9 passed** |
| Desktop `lineTax` inclusive/exclusive | Screen 04 Vitest + `src/features/checkout/tax.test.ts` **8 passed** |
| Live invoice preview | POS and Business Pro both call shared `lineTax` |

### Evidence (commands)

| Check | Result |
|---|---|
| Desktop Vitest `src/features/settings` | **36 passed** (8 files) |
| Desktop Vitest checkout tax | **8 passed** |
| `pnpm exec tsc -p tsconfig.json --noEmit` (desktop) | **Passed** (exit 0) |
| `pnpm exec tsc -p tsconfig.json --noEmit` (web) | **Passed** (exit 0) |
| API `test_settings.py -k "tax or identity"` | **3 passed** |
| API `test_tax_authority.py` | **9 passed** |
| API `test_foundations.py -k tax` | **9 passed** |
| Desktop Rust `cargo test` | **159 passed** (exit 0) |

```text
# apps/desktop
pnpm exec vitest run src/features/settings --reporter=dot
# Test Files  8 passed (8)
# Tests  36 passed (36)

pnpm exec tsc -p tsconfig.json --noEmit
# exit 0

pnpm exec vitest run src/features/checkout/tax.test.ts --reporter=dot
# 8 passed

# apps/api
pnpm test -- tests/test_settings.py -q --tb=short -k "tax or identity"
# 3 passed, 6 deselected

pnpm test -- tests/test_tax_authority.py -q --tb=line
# 9 passed

pnpm test -- tests/test_foundations.py -q --tb=line -k tax
# 9 passed, 7 deselected
```

### Screenshots

Capture Tax & invoicing at 100% / 125% / 150% / 200% zoom for visual sign-off. Automated coverage asserts compact sections, categories DataTable, preview and save-bar copy.

### Limitations / deliberate non-inventions

- Design mock invoice prefix, next invoice number, VAT return frequency, effective-from date, and “+ Add category” are **not** implemented; they are not fields on the shared tax API.
- “Calculate VAT on sales / purchases” dual toggles are not separate API flags; registration drives whether tax is charged on sales. Purchase VAT is not a separate business_settings switch.
- Category Active toggles and Default radios are display of the fixed profile, not editable POS records.
- Branch tax overrides remain on Business Pro branch tax screens; Screen 04 is the business-wide canonical tax record only.
- Manual zoom screenshots were not captured in this pass.

## Screen 05 — Sales & POS Rules

Status: **PASSED WITH LIMITATIONS**

### Ownership and sync

| Concern | Contract |
|---|---|
| Canonical records | `business_settings.pos_policy` (`PUT /api/v1/settings/pos-policy`) and sales-adjacent `module_settings` (`PUT /api/v1/settings/modules`) |
| Who may change | **Business Pro only** — business-wide admin with `settings:manage` and `store_id is null`. POS register scope is **not** authorized to write (unlike tax/identity) |
| POS role | Read-only display of the last accepted snapshot (`resolvePosPolicy` + module defaults). Sync status Synced / Offline snapshot |
| Revision | `entitlement_revision` + `acceptBusinessSettings` refuse stale register overwrites of newer Business Pro values |
| History | Policy changes do not rewrite completed sales, discounts already applied, or closed returns |

### Profile / capability awareness

| Profile signal | Screen behaviour |
|---|---|
| F&B (`restaurant` / `cafe` / `quick_service`) | Order cancellations (`voids.*`); open tabs / tables / split bills from enabled modules; tips & service charge when `TipsServiceCharge` |
| Retail (grocery, electronics, fashion, laundry, …) | Returns & refunds (`returns.*`); weighed / serial / FEFO switches from capabilities |
| `GiftCards` | Gift card min/max/expiry card |
| Grocery till (`Fefo` or `WeighedItems`) | Bags & FEFO alert days from `module_settings` |
| Tax on sales | Read-through of Screen 04 tax fields (registration, rate, inclusive/exclusive, STANDARD/ZERO/EXEMPT) |

### Business Pro / POS field parity

| Area | POS (`SalesPosRulesPanel`) | Business Pro |
|---|---|---|
| Discounts | Read-only limit + reasons | `TillRulesSettings` editable |
| Returns / voids | Profile-gated read-only | Same sections editable in Business Pro |
| Tips / service charge | Read-only when module on | `ModuleSettingsPanel` |
| Gift cards / bags | Read-only when module on | Till rules / modules |
| Open tabs / order types as freeform settings | **Not invented** — shown as enabled-module status only | Capabilities, not `pos_policy` fields |
| Design-mock SKU / auto-close / inventable toggles | **Not implemented** | **Not invented** |

### Bidirectional synchronization evidence

| Direction | Evidence |
|---|---|
| Business Pro → POS | Registers cache `pos_policy` / `module_settings` via settings + capability snapshot; Screen 05 renders accepted values; stale revisions refused |
| POS → Business Pro | **Not permitted by ownership.** `PUT /settings/pos-policy` and `/modules` reject register/device actors. Read-only POS is the correct sync model for this screen |
| Conflict / stale | Desktop `acceptBusinessSettings` tests; API till policy validation in `test_fashion_till.py` |
| Permissions | Managed badge + disabled controls; no Save bar on POS |

### Evidence (commands)

| Check | Result |
|---|---|
| Desktop Vitest `src/features/settings` | **41 passed** (9 files) |
| Desktop `tsc --noEmit` | **Passed** |
| Web `tsc --noEmit` | **Passed** |
| API `tests/test_settings.py` | **9 passed** |
| API `tests/test_fashion_till.py` (pos-policy) | **9 passed** |
| Desktop Rust `cargo test` | **159 passed** |

```text
# apps/desktop
pnpm exec vitest run src/features/settings --reporter=dot
# Test Files  9 passed (9)
# Tests  41 passed (41)

pnpm exec tsc -p tsconfig.json --noEmit
# exit 0

# apps/web
pnpm exec tsc -p tsconfig.json --noEmit
# exit 0

# apps/api
pnpm test -- tests/test_settings.py -q --tb=line
# 9 passed

pnpm test -- tests/test_fashion_till.py -q --tb=line -k "pos_policy or pos-policy or till"
# 9 passed

# apps/desktop/src-tauri
cargo test --quiet
# 159 passed
```

### Screenshots

Capture Sales & POS rules at 100% / 125% / 150% / 200% zoom for visual sign-off. Automated coverage asserts two-column cards, managed ownership and cafe void/tips sections.

### Limitations / deliberate non-inventions

- POS does **not** edit till rules or module settings; ownership remains Business Pro (`managed: true`).
- Design-mock fields (SKU generation, auto-close bill, inventable “require customer for credit”, editable order-type dropdowns, etc.) are omitted when no canonical setting exists.
- Refund method matrices beyond `voids.prepaid_refund` and returns conditions are not invented.
- Manual zoom screenshots were not captured in this pass.

## Screen 06 — Products & Inventory

Status: **PASSED WITH LIMITATIONS**

### Ownership and sync

| Concern | Contract |
|---|---|
| Canonical records | Inventory-related `module_settings` (`fefo`, `weighed_items`, `bags`, `department_keys`) via `PUT /api/v1/settings/modules`; capabilities on the business profile; per-product / per-branch inventory APIs |
| Who may change modules | **Business Pro only** — business-wide `settings:manage` (`store_id is null`). POS cannot write modules |
| Catalogue master data | Categories / products / units / stock via Inventory workspace APIs — not duplicated as POS settings |
| POS role | Read-only `ProductsInventoryPanel`; Synced / Offline snapshot; hand-off links into Inventory tabs |
| Integrity | `inventory_levels` + `stock_movements` / `move_stock` remain authoritative; settings never rewrite on-hand |
| History | Product price snapshots and completed sales unchanged |

### Profile / capability coverage

| Signal | Screen behaviour |
|---|---|
| F&B | Menu catalogue copy; recipes / modifiers switches; hide retail variant emphasis |
| Grocery / weighed / FEFO | Scale barcode prefixes, PLU length, FEFO alert days, bags & department keys |
| Electronics / serial | Serial capability switch; IMEI workspace via Inventory |
| Fashion | Variants matrix capability switch |
| All | Units / categories / stock location links when inventory permissions allow |

### Business Pro / POS field parity

| Area | POS | Business Pro |
|---|---|---|
| FEFO alert days | Read-only when `Fefo` | `ModuleSettingsPanel` |
| Scale barcodes | Read-only when `WeighedItems` | Same |
| Bags / department keys | Read-only when grocery till caps | Same |
| Recipes / modifiers / serial / variants | Capability status switches | Profile / modules |
| SKU generator, barcode symbology default, FIFO costing toggle, negative stock, default margin | **Not invented** (no tenant settings API) | Not on settings either (costing is accounting API) |
| Units / categories / stock | Navigate to Inventory tabs | `/inventory/*` |

### Bidirectional synchronization evidence

| Direction | Evidence |
|---|---|
| Business Pro → POS | Registers cache `module_settings` + capabilities; Screen 06 renders accepted values; `acceptBusinessSettings` refuses stale revisions |
| POS → Business Pro (modules) | **Not permitted.** Ownership matches Screen 05 till rules |
| Inventory master data | Existing inventory APIs; Settings only deep-links with permission checks |
| Offline | Links disabled; offline snapshot status; inventory stays closed offline |

### Evidence (commands)

| Check | Result |
|---|---|
| Desktop Vitest `src/features/settings` | **45 passed** (10 files) |
| Desktop `tsc --noEmit` | **Passed** |
| Web `tsc --noEmit` | **Passed** |
| API `tests/test_settings.py` | **9 passed** |
| Desktop Rust `cargo test` | **159 passed** |

```text
# apps/desktop
pnpm exec vitest run src/features/settings --reporter=dot
# Test Files  10 passed (10)
# Tests  45 passed (45)

pnpm exec tsc -p tsconfig.json --noEmit
# exit 0

# apps/web
pnpm exec tsc -p tsconfig.json --noEmit
# exit 0

# apps/api
pnpm test -- tests/test_settings.py -q --tb=line
# 9 passed

# apps/desktop/src-tauri
cargo test --quiet
# 159 passed
```

### Screenshots

Capture Products & inventory at 100% / 125% / 150% / 200% zoom for visual sign-off. Automated coverage asserts two-column cards, managed ownership, cafe recipe/modifier switches and no invented SKU generator.

### Limitations / deliberate non-inventions

- Design-mock SKU prefix/length, barcode type, costing FIFO, default margin, allow-negative-stock, and “block expired sales” toggles are **omitted** — they are not tenant settings on `GET /settings`.
- POS does **not** save module settings; no Discard/Save bar (read-only ownership).
- Costing method remains on `PUT /api/v1/accounting/costing-method`, not this screen.
- Manual zoom screenshots were not captured in this pass.

## Screen 07 — Customers & Loyalty

Status: **PASSED WITH LIMITATIONS**

### Ownership and sync

| Concern | Contract |
|---|---|
| Loyalty rules | `business_settings.loyalty` via `GET/PUT /api/v1/loyalty/settings` — write requires `settings:manage` (Business Pro) |
| Credit | Per-customer fields + `Capability.B2bCredit`; not business-wide credit defaults |
| Customer groups | `/api/v1/price-lists/groups` — edited in Business Pro Inventory → Price lists |
| Customer codes | Server `_next_code` from name (`STEM-####`); **no** configurable `CUS` prefix |
| POS role | Read-only `CustomersLoyaltyPanel`; Synced / Offline snapshot |
| F&B | B2B credit ledger card explains profile block; unpaid bills ≠ B2B credit |

### Profile / capability coverage

| Signal | Behaviour |
|---|---|
| `Loyalty` | Earn/redeem/expiry display + membership tiers DataTable |
| `B2bCredit` and not F&B | Credit & accounts card for module / role / per-customer limits |
| F&B | No B2B ledger; guest lookup + Open Customers |
| Retail + pricing/customers permission | Customer groups DataTable |

### Field parity (no inventions)

| Design mock | Canonical treatment |
|---|---|
| Customer ID prefix `CUS` | Shown as Auto (NAME-####) — not editable |
| Default credit limit / payment term toggles | Per-customer only; not inventable globals |
| + Add tier / + Add group | Omitted — edit in Business Pro |
| Save / Discard | Omitted — POS read-only ownership |

### Evidence (commands)

| Check | Result |
|---|---|
| Desktop Vitest `src/features/settings` | **48 passed** (11 files) |
| Desktop `tsc --noEmit` | **Passed** |
| Web `tsc --noEmit` | **Passed** |
| API loyalty pytest | **3 passed** (`-k loyalty`) |
| Desktop Rust `cargo test` | **159 passed** |

```text
# apps/desktop
pnpm exec vitest run src/features/settings --reporter=dot
# Test Files  11 passed (11)
# Tests  48 passed (48)

pnpm exec tsc -p tsconfig.json --noEmit
# exit 0

# apps/api
pnpm test -- -q --tb=line -k loyalty
# 3 passed, 1301 deselected

# apps/desktop/src-tauri
cargo test --quiet
# 159 passed
```

### Limitations

- POS does not write loyalty settings, groups or credit defaults.
- Manual zoom screenshots were not captured in this pass.

## Screen 08 — Export Data

Status: **PASSED WITH LIMITATIONS**

### Ownership and sync

| Concern | Contract |
|---|---|
| POS exports | Immediate JSON download via `GET /api/v1/sales` and `GET /api/v1/customers` (`portal:reports_read` / `customers:manage`) |
| Files | Stay on the register; not broadcast to other tills |
| Export policy sync | **None** — no shared export-policy document; no Save/Discard |
| Business Pro | Separate GL CSV / e-invoice ZIP on portal Exports page (`reports:vat`) |
| Offline | Export refused with clear message; no SQLite sales/customer dump on this screen |
| Secrets | Never included |

### Dataset / format coverage

| Dataset | Format | Status |
|---|---|---|
| Sales & bills | JSON (max 200, optional `branch_id`) | **Supported** |
| Customers | JSON (max 200) when `customers:manage` | **Supported** |
| Products / inventory / purchases / stock movements / suppliers / payments / returns / loyalty | — | **Unavailable** on this screen (no tested POS exporter) |
| Excel / ZIP compression | — | **Not offered** (would mislabel JSON) |
| Scheduled exports | — | **Unsupported** (documented, no fake schedules) |
| Recent exports | Session history of real downloads | **Supported** (this register only) |

### Evidence

| Check | Result |
|---|---|
| Desktop Vitest `src/features/settings` | **52 passed** (12 files) |
| Desktop + web `tsc --noEmit` | **Passed** |
| API `tests/test_settings.py` | **9 passed** |
| Rust `cargo test` | **159 passed** |

```text
# apps/desktop
pnpm exec vitest run src/features/settings --reporter=dot
# Test Files  12 passed (12)
# Tests  52 passed (52)

pnpm exec tsc -p tsconfig.json --noEmit
# exit 0

# apps/api
pnpm test -- tests/test_settings.py -q --tb=line
# 9 passed

# apps/desktop/src-tauri
cargo test --quiet
# 159 passed
```

### Limitations

- Quick-export tiles for Products/Inventory/Purchases/Stock movements are visible but disabled.
- No date-range filter on `list_sales` — UI labels “Latest authorized page”.
- Manual zoom screenshots were not captured in this pass.

## Screen 09 — Staff & Permissions

Status: **PASSED WITH LIMITATIONS**

### Ownership and sync

| Concern | Contract |
|---|---|
| Role definitions / permission matrices | **Shared.** POS Super Admin / RolesManage can CRUD roles via `/api/v1/roles*` (same as Business Pro). Staff assignment uses `grantableRoleNames` (permission subset) |
| POS staff create / edit / disable / PIN reset | Local SQLite + staff provisioning outbox → `POST /users/provision` + staff-feed (separate from sales `sync_queue`) |
| Offline staff | Remain local until server accepts; rejected events do not unlock other tills |
| PIN / Argon2 | 4-digit PIN, Argon2id verifier, 5-attempt / 5-minute lockout; local unlock never issues an online access token |
| Secrets | PIN hashes / verifiers / tokens never rendered, logged, or claimed synced unless the approved security path requires them |

### Permission matrix (register)

| Actor | May grant | May provision staff | Notes |
|---|---|---|---|
| Cashier | — | No | No Staff route (`canManageStaff`) |
| Store Manager | Cashier | Yes (branch seats) | Cannot create Store Manager / Super Admin / Platform Super Admin |
| Super Admin | Cashier, Store Manager | Yes | Cannot create Platform Super Admin from register |
| Platform Super Admin | — | No on register | Portal-only |

### UI cards (design match)

| Card | Behaviour |
|---|---|
| Staff | Search + status filter; DataTable Code / Name / Role / Active·Inactive / Last login (— when unavailable) / Actions (Edit, Reset PIN, Deactivate) |
| Roles & Permissions | Grantable roles table; **Add Role** visible but **disabled** (Business Pro owns creation) |
| POS Access & Registers | Read-only default role + Selected Registers; session timeout shows — (no idle logout setting); per-role register scope + key functions |
| Security & Policies | Real PIN policy (length 4, lockout); 2FA / IP / idle logout shown **off** and disabled — not inventable On toggles |
| Synchronization & Ownership | Last Synced, Status, Seats, Business Pro (Authoritative); no fake Save / Discard / Open in Business Pro |

### Bidirectional synchronization evidence

| Direction | Evidence |
|---|---|
| Business Pro → POS | Role ceilings + accepted staff via staff-feed / cached_users; Settings sync stamp on header |
| POS → Business Pro | `submit_staff_provisioning` / API `tests/test_staff_provision.py`; pending durable in SQLite outbox |
| Conflict / reject | Rejected provisioning clears access elsewhere; status labels distinguish pending / rejected / server active |
| Idempotency / scope | Tenant · branch · register · role hierarchy enforced in Rust `staff.rs` + API provision |

### Evidence (commands)

| Check | Result |
|---|---|
| Desktop Vitest `src/features/settings` | **54 passed** (13 files) |
| Desktop `tsc --noEmit` | **Passed** |
| Web `tsc --noEmit` | **Passed** |
| API `tests/test_staff_provision.py` | **4 passed** |
| Desktop Rust `cargo test staff` | **4 passed** (staff filter) |

```text
# apps/desktop
pnpm exec vitest run src/features/settings --reporter=dot
# Test Files  13 passed (13)
# Tests  54 passed (54)

pnpm exec tsc -p tsconfig.json --noEmit
# exit 0

# apps/web
pnpm exec tsc -p tsconfig.json --noEmit
# exit 0

# apps/api
pnpm test -- tests/test_staff_provision.py -q --tb=line
# 4 passed

# apps/desktop/src-tauri
cargo test --quiet staff
# 4 passed (155 filtered out)
```

### Screenshots

Capture Staff & Permissions at 100% / 125% / 150% / 200% zoom for visual sign-off. Automated coverage asserts two-column cards, disabled Add Role, PIN policy facts, and no Save/Discard inventables.

### Limitations / deliberate non-inventions

- Last login is not stored on `cached_users` — column shows —.
- Role creation, custom permission matrices, 2FA, IP allowlists, idle session timeout, and password-rotation days are **not** register-writable; design chrome may show disabled / Off controls with honest hints.
- No Activate path beyond server re-accept; Deactivate uses existing `disable_register_staff`.
- Manual zoom screenshots were not captured in this pass.

## Screen 10 — Modules & Add-ons

Status: **PASSED WITH LIMITATIONS**

### Ownership and sync

| Concern | Contract |
|---|---|
| Business profile / module toggles | **Business Pro authoritative** (`PUT /settings/profile`). POS is read-only |
| Module behaviour settings | Business Pro (`PUT /settings/modules`); POS surfaces links to Sales / Inventory / Customers / Laundry settings |
| Subscription / add-on purchases | Business Pro `/subscription` and billing checkout — **not** on the register |
| Accepted snapshot | `GET /settings` → capabilities cache + `entitlement_revision`; stale revisions refused via `acceptBusinessSettings` |
| Plan name / cycle | Optional online `GET /api/v1/billing/access` (retail whitelist `/api/v1/billing/access` only). Offline / `billing_unavailable` → honest — / note. Never invent plan names |

### Module coverage

| Source | POS behaviour |
|---|---|
| `PROFILE_ELIGIBLE[profile]` | Catalogue cards for this business type only |
| `useCapabilities().enabled` / `planned` | Enabled / planned / disabled states; switches **disabled** |
| `purchased_capabilities` / `promotional_*` | Add-ons panel: Installed / Promo / Expired |
| Design-mock core tiles (Sales & POS, CRM, …) | **Not invented** — canonical `CAPABILITIES` only |
| Install / Manage Subscription / Save | **Not offered** (no desktop deep link; no POS write) |

### Bidirectional synchronization evidence

| Direction | Evidence |
|---|---|
| Business Pro → POS | Profile/capability writes bump `entitlement_revision`; register applies via settings sync / `applyProfile` |
| POS → Business Pro (toggles) | **Not permitted.** Read-only POS is the correct ownership model |
| Conflict / stale | `acceptBusinessSettings` refusal covered in Screen 10 Vitest |
| Authorization | Module APIs and capability gates remain server/native enforced |

### Evidence (commands)

| Check | Result |
|---|---|
| Desktop Vitest `src/features/settings` | **61 passed** (15 files) |
| Desktop `tsc --noEmit` | **Passed** |
| Web `tsc --noEmit` | **Passed** |
| API `tests/test_capabilities.py` + `test_settings.py` | **88 passed** |
| Desktop Rust `cargo test retail::` | **4 passed** (billing/access whitelist) |

```text
# apps/desktop
pnpm exec vitest run src/features/settings --reporter=dot
# Test Files  15 passed (15)
# Tests  61 passed (61)

pnpm exec tsc -p tsconfig.json --noEmit
# exit 0

# apps/web
pnpm exec tsc -p tsconfig.json --noEmit
# exit 0

# apps/api
pnpm test -- tests/test_capabilities.py tests/test_settings.py -q --tb=line
# 88 passed

# apps/desktop/src-tauri
cargo test --quiet retail::
# 4 passed
```

### Screenshots

Capture Modules & Add-ons at 100% / 125% / 150% / 200% zoom for visual sign-off. Automated coverage asserts two-column layout, filters, read-only switches, and no Install/Save inventables.

### Limitations / deliberate non-inventions

- Module catalogue is capability-based, not the mock’s invented “Sales & POS / Inventory / CRM” product tiles.
- No Install, purchase pricing, Manage Plan, Manage Subscription, or Save/Discard on POS.
- Semantic module versions (`v5.2.0`) are not stored — UI shows `entitlement_revision` as `rN`.
- Manual zoom screenshots were not captured in this pass.

## Screen 12 — Integrations

Status: **PASSED WITH LIMITATIONS**

Compact redesign numbering uses **Screen 12** for Integrations (prompt). Section-by-section acceptance lists Integrations as #11; Alerts as #12. Note the offset in cross-doc references.

### Ownership and sync

| Concern | Contract |
|---|---|
| Third-party credentials | **Business Pro / server authoritative.** Secrets never enter POS SQLite or UI |
| Delivery channels | Live `GET /api/v1/channels` via existing restaurant whitelist; webhook secret never listed |
| Payments | Live `GET /api/v1/payments/config` via existing payments passthrough; `configured` / `simulated` / missing **env key names** only |
| Delivery Integrations plugin | Honesty card only — `/api/v1/delivery/*` **not** whitelisted; awaiting_partner brands never Installable |
| Reach / messaging | Honesty card only — `/api/v1/reach/*` and `/messaging/*` **not** whitelisted |
| Register hardware | Link to `#/settings/hardware` — register-local, not a business-wide integration |
| Config version | `entitlement_revision` as `rN` on Synchronization & Ownership |
| Offline | Honesty note; no Connected/Synced claim from invented live status |

### Supported-provider matrix (POS catalogue)

| Surface | Source of truth | POS behaviour |
|---|---|---|
| Card / BNPL providers (`simulator`, `ngenius`, `geidea`, `tabby`, `tamara`) | `PaymentsConfig` | Labels + configured/simulated; no keys |
| Delivery channels (tenant-defined names) | `DeliveryChannel[]` | Active/Paused; webhook **path** only |
| Delivery Integrations | Capability gate | Managed in Business Pro copy |
| Customer messaging (WhatsApp / SMS / Email) | Capability `axiz_reach` | Managed in Business Pro Reach copy |
| Receipt printer & drawer | Local register | Navigate to hardware settings |
| Xero / QuickBooks / Shopify / OAuth marketplace | — | **Not invented** |
| UAE e-Invoicing / EC marketplace | Portal add-ons | **Omitted** from POS catalogue |

### Bidirectional synchronization evidence

| Direction | Evidence |
|---|---|
| Business Pro → POS (channels / payments) | Existing channel create and payment env config appear on next register read of already-whitelisted GETs |
| POS → Business Pro (credentials) | **Not permitted.** No Install / Connect / Disconnect / Save on POS |
| Secrets | Channel secret returned once on Business Pro create/rotate only; POS list schema has no secret field |
| Stale settings | `acceptBusinessSettings` refusal covered in Screen 12 Vitest |
| Path guards | No new Reach/delivery whitelist entries; Rust `payments::` and `retail::` path tests still pass |

### Security checks

| Check | Result |
|---|---|
| No webhook secrets in catalogue JSON | Catalogue unit test |
| No Install / Save / Discard / Disconnect chrome | Panel Vitest |
| Offline honesty without false Connected claims | Panel Vitest |
| Invented ERP/OAuth names absent | Catalogue + panel Vitest |

### Evidence (commands)

| Check | Result |
|---|---|
| Desktop Vitest `src/features/settings` | **70 passed** (17 files) |
| Desktop `tsc --noEmit` | **Passed** |
| Web `tsc --noEmit` | **Passed** |
| API `tests/test_channels.py` | **4 passed** |
| Desktop Rust `cargo test payments::` | **1 passed** |
| Desktop Rust `cargo test retail::` | **4 passed** |

```text
# apps/desktop
pnpm exec vitest run src/features/settings --reporter=dot
# Test Files  17 passed (17)
# Tests  70 passed (70)

pnpm exec tsc -p tsconfig.json --noEmit
# exit 0

# apps/web
pnpm exec tsc -p tsconfig.json --noEmit
# exit 0

# apps/api
pnpm test -- tests/test_channels.py -q --tb=line
# 4 passed

# apps/desktop/src-tauri
cargo test --quiet payments::
# 1 passed
cargo test --quiet retail::
# 4 passed
```

Note: `tests/test_integrated_payments.py` currently fails 3 cases on unrelated sale-return window (`sync_rejected` / 30-day window). Not caused by Screen 12; channels + payments path guards cover the POS integrations surface.

### Screenshots

Capture Integrations at 100% / 125% / 150% / 200% zoom for visual sign-off. Automated coverage asserts filters, ownership strip, Sync & Health, and no Install/Save/secret inventables.

### Limitations / deliberate non-inventions

- No unified Integrations marketplace; Business Pro keeps channels, `/delivery`, `/reach`, `/payments` as separate surfaces.
- Named delivery marketplaces stay `awaiting_partner` and are not shown as Installable on POS.
- Messaging connection status is not pulled onto the register in this pass.
- Conflict / scheduler metrics are not invented when APIs do not expose them.
- Manual zoom screenshots were not captured in this pass.

## Screen 13 — Alerts & Notifications

**Status:** PASSED WITH LIMITATIONS  
**Route:** `settings/notifications` (`id: "notifications"`, label **Alerts & notifications**, `managed: true`)  
**Panel:** `AlertsNotificationsPanel` (`data-settings-alerts-notifications`)  
**Helpers:** `alertsNotifications.ts` (mirrors API `DEFAULT_EVENTS`; FEFO from `module_settings`)

Note: Compact redesign numbers this as **Screen 13**. Section-by-section acceptance historically listed Alerts as **#12**; Integrations took Screen 12 in the compact pass.

### What shipped

Read-only compact Alerts surface. No Save/Discard, Add Rule, Configure/Test/Disconnect, Push channel, or messaging/Reach API whitelist. Event switches are disabled; values stay Off/unknown because `message_events` is not on `BusinessSettingsOut` / POS `GET /settings`.

| Card | Content |
|---|---|
| Ownership strip | Business Pro authoritative; register does not edit Reach automations |
| Filters | All + categories that have at least one real row (Inventory / Sales / Operations / Finance / Approvals) |
| Notification channels | WhatsApp / SMS / Email honesty rows only — Managed / Not on this register; no Push |
| Event alerts | Disabled switches for known `DEFAULT_EVENTS` keys with Reach-aligned labels; capability-gated (Repairs, Quotes/Layaway, Customer Reorders, Promotions) |
| Inventory threshold | When `Capability.Fefo`: read-only `module_settings.fefo.alert_days` (same snapshot as Sales/Products) |
| Notification rules | Honesty card — no rules/recipient matrix API on POS; configure in Business Pro Reach |
| Templates & messages | Honesty by Email / WhatsApp / SMS — templates managed in Business Pro Reach; no fake counts |
| Operational | Register online/offline (optional `registerStatus`); subscription lock from capabilities — disabled honesty switches |
| Laundry | Same panel for all profiles; short laundry honesty line when `profile === "laundry"` (no inventable laundry channel) |
| Sync & Ownership | Last Synced, Status, `r{entitlement_revision}`, Business Pro (Authoritative), `settingsAuditSummary` |

### Event / channel matrix (real only)

**Channels (honesty):** `whatsapp` · `sms` · `email` — from `packages/shared-types` messaging model. No push/desktop provider.

**Customer message events** (mirror of `apps/api/app/services/message_defaults.py` `DEFAULT_EVENTS`):

| Key | Category filter | Capability gate |
|---|---|---|
| `receipt` | Sales | — |
| `statement` | Finance | — |
| `overdue_reminder` | Finance | — |
| `warranty_expiry` | Operations | Repairs |
| `repair_ready` | Operations | Repairs |
| `repair_estimate` | Approvals | Repairs |
| `layaway_reminder` | Finance | Quotes/Layaway |
| `reorder_due` | Inventory | Customer Reorders |
| `coupon_issued` | Sales | Promotions |
| `reservation_confirmed` / `_updated` / `_cancelled` | Operations | — |

**Not invented as messaging toggles:** low-stock, expiry (beyond FEFO days), high-discount, shift, offline-as-channel, backup, license.

### Ownership & sync

- Authoritative: Business Pro → Reach Automations (`/api/v1/messaging/settings`) and module FEFO settings.
- POS: accepts settings snapshot only; FEFO days already sync via `module_settings` / Business Pro modules.
- Offline: honesty note; does not claim Synced event-toggle state from inventables.
- Retail whitelist: still **no** `/api/v1/messaging/*` or `/api/v1/reach/*` in `retail.rs`.

### Test evidence

```
# apps/desktop
pnpm exec vitest run src/features/settings --reporter=dot
# includes alertsNotifications.test.ts + settingsAlertsNotifications.test.tsx (Screen 13)
pnpm exec tsc -p tsconfig.json --noEmit

# apps/web
pnpm exec tsc -p tsconfig.json --noEmit

# apps/desktop/src-tauri
cargo test --quiet retail::
# 5 passed (no messaging/reach path additions)
```

Note: `tests/test_messaging.py::test_messages_respect_consent_and_dispatch_through_the_log_provider` currently fails on unrelated `KeyError: 'whatsapp_opt_in'`. Not caused by Screen 13; POS does not call messaging APIs in this pass.

### Screenshots

Capture Alerts at 100% / 125% / 150% / 200% zoom for visual sign-off. Automated coverage asserts filters, ownership, FEFO when capability on, offline note, and no Save / Add Rule / Install / Configure / Test / webhook secrets.

### Limitations / deliberate non-inventions

- No POS whitelist of messaging or Reach endpoints.
- No Add/Edit/Delete notification rules or recipient matrix.
- No Push / desktop notification providers.
- No template edit, preview send, or Test Connection.
- Event switches remain Off/unknown until a future snapshot exposes `message_events` (out of this pass).
- Manual zoom screenshots were not captured in this pass.

## Screen 17 — Security & Session

**Route:** `#/settings/security`  
**Panel:** `apps/desktop/src/features/settings/SecuritySessionPanel.tsx`  
**Helpers:** `securitySession.ts`

### Ownership

| Concern | Owner |
|---------|--------|
| Roles, portal passwords, user lifecycle, audit history | Business Pro (authoritative) |
| PIN unlock, local lockout (5 attempts / 5 min), session lock, DPAPI activation seal | This register |
| Idle auto-logout, 2FA/SMS OTP, password expiry, remember-device, single-session enforcement, active-session counts | **Unavailable** — not invented as working toggles |
| PIN verifiers, passwords, private keys, bearer tokens | Never shown or synced as ordinary settings |

### What the screen shows (real data only)

- Current signed-in user, role, branch scope, unlock time, online vs offline unlock.
- Register code, activation, entitlement/readiness, app version.
- Fixed PIN policy facts and 24-hour local session persistence window.
- Read-only permission group summary and sensitive operational grants for the current session.
- Compact recent security events via `GET /api/v1/audit-logs` when `audit:read` is present (same pipeline as Screen 14).
- Sync/ownership footer with settings `updated_at` and `entitlement_revision`.

Lock Register remains in the outer POS sidebar only.

### Synchronization evidence

- Business settings / entitlement revision continues through existing `GET /api/v1/settings` snapshot + `acceptBusinessSettings` stale rejection.
- Offline unlock still returns `mode: "offline"` with **no** access token (`auth.rs` / `session.ts`).
- Security events are append-only Business Pro audit rows; the panel never edits or deletes them.
- Staff role/PIN provisioning remains Screen 09; this screen links there instead of duplicating RBAC.

### Tests run

```bash
# Desktop
pnpm exec vitest run src/features/settings/securitySession.test.ts src/features/settings/settingsSecuritySession.test.tsx --reporter=dot
pnpm exec tsc -p tsconfig.json --noEmit

# Related audit retail whitelist (security events path)
cd apps/desktop/src-tauri && cargo test --lib retail::tests -- --nocapture
```

### Screenshots

Capture Security & Session at 100% / 125% / 150% / 200% zoom for visual sign-off. Automated coverage asserts session identity, offline honesty, no Save/Discard, and no invented Active Sessions / 2FA Enabled / password-expiry metrics.

### Limitations / deliberate non-inventions

- No tenant Security Policy API; no editable switches for unsupported features.
- No Active Sessions / Total Users / 2FA Enabled metric cards (no authorized aggregate APIs).
- No password expiry, SMS OTP, or remember-device controls.
- Idle session timeout remains `—`.
- Manual zoom screenshots were not captured in this pass.

## Screen 15 / 16 / 20 / 22 — Connectivity & Offline (unified)

**Status:** PASSED WITH LIMITATIONS  
**Route:** `#/settings/connectivity` (`id: "connectivity"`, label **Connectivity & offline**)  
**Panel:** `ConnectivityOfflinePanel` (`data-settings-connectivity`)  
**Tabs (AxizTabs):** Overview · Network · Printer & Drawer · Offline Mode · Synchronization · Data & Diagnostics

Legacy sidebar entries **Printer & drawer**, **Sync & data**, and **Diagnostics** collapse into this page. Deep links:

| Legacy hash | Opens |
|---|---|
| `#/settings/hardware` / `#/settings/receipts` | Connectivity → Printer & Drawer |
| `#/settings/sync` | Connectivity → Synchronization |
| `#/settings/diagnostics` | Connectivity → Data & Diagnostics |

### What shipped

- Overview dashboard: connection status, offline-first status, sync counts + Sync Now, printer one-liner, ownership strip.
- Network: Refresh / Test Connection via existing `connectivity_status`; production loopback reported Offline (never silent localhost online).
- Printer & Drawer: redesigned `ReceiptHardwareCard` (status cards + right-column sample preview + quick actions) and existing `PrinterSettingsModal`; scale card when weighed items enabled.
- Offline Mode: honest gates for what works offline vs requires online authorization (no fake policy toggles).
- Synchronization: pending / rejected / conflict from existing Tauri counts; Sync Now → `flush_sync`; View Queue → Sync Center.
- Data & Diagnostics: SQLite / available / disposable cache sizes; Clear Cache (media only); redacted `register-diagnostics.json` export.

### Ownership

- Printer queues, paper width, drawer settings: register-local SQLite.
- Receipt language + business policies: Business Pro sync (unchanged contracts).
- Never sync another register’s Windows queue identifiers as business-wide settings.

### Tests run

```bash
pnpm exec vitest run src/features/settings/settingsRoutes.test.ts src/features/settings/settingsOverview.test.tsx src/features/settings/connectivityOfflinePanel.test.tsx --reporter=dot
pnpm exec tsc -p tsconfig.json --noEmit
cd apps/desktop/src-tauri && cargo test --lib printer:: connectivity:: media_cache:: -- --test-threads=8
```

### Limitations

- Standalone USB/serial/network drawer controllers remain refused (`VERIFIED_CONTROLLERS` empty) — UI + diagnostics only.
- Thermal / MTP-3 physical print and drawer pulse: **NOT RUN** (Windows queue discovery/GDI software path only).
- Manual zoom screenshots at 100–200% not captured in this pass.
- No production deploy.

## Screen 18 — Appearance & Language

Status: **PASSED WITH LIMITATIONS**

Route: `#/settings/appearance` · Panel: `AppearancePanel` (`data-settings-appearance`)

### Ownership

| Setting | Owner | Persistence |
|---|---|---|
| Theme (light / dark / system) | Register-local | `ai-pos.register.theme` |
| Accent color | Register-local | `ai-pos.register.primary-color` |
| Density / product photos | Register-local | `ai-pos.register.density`, `ai-pos.register.show-images` |
| UI language EN/AR + RTL | Device-local | `ai-pos.language` (same as header) |
| Business Pro brand `primary_color` | Business-wide | Read-only mirror when settings loaded |
| Receipt language | Business-wide | Connectivity → Printer & Drawer (link only) |
| Catalogue grid/list | Per cashier | Checkout toolbar (`cataloguePreference`) — not duplicated here |

Register appearance stays in existing localStorage keys (offline-safe). No parallel SQLite preference store was invented for theme/accent.

### Implemented

- Compact two-column cards using shared `SettingsCard` / form primitives.
- Light / Dark / System theme (header ThemeToggle includes System).
- Accent presets, custom hex, contrast warning, Reset appearance defaults.
- UI language select + header LanguageSwitch share one key; RTL via `applyDocumentLocale`.
- Live regional examples (date / time / number / currency display) — formats do not alter stored amounts.
- Density + show images; live POS preview (`data-appearance-preview`) reflects theme, density, images, locale direction.
- Accessibility: larger touch (= Large density), OS reduce-motion status, focus rings informational.
- `initPrimaryColor()` on desktop boot so accent survives reload.
- Receipt language opened via deep link to Connectivity printer tab.

### Evidence

| Check | Result |
|---|---|
| System theme resolve | `RegisterLayout.test.ts` |
| Appearance markup / preview / ownership | `settingsAppearance.test.tsx` |
| Accent utilities | `theme.test.ts` |
| Desktop Vitest (appearance + layout + theme) | **10 passed** |
| `pnpm exec tsc -p tsconfig.json --noEmit` | **Passed** (exit 0) |
| API / Rust | Unchanged (no new sync contracts) |
| Production deploy | Not performed |

### Deliberate non-inventions

- No SQLite duplicate store for register theme/accent.
- No stored date/number format preference enums.
- No default post-login screen preference.
- No invented high-contrast or font-scale modes.
- No uploading register accent/theme as tenant `primary_color`.
- No Pending Sync chip for register-local preferences.
- Manual zoom screenshots at 100–200% not captured in this pass.

## Screen 19 — Keyboard & Shortcuts

**Route:** `#/settings/keyboard`  
**Panel:** `apps/desktop/src/features/settings/KeyboardShortcutsPanel.tsx`  
**Catalog:** `keyboardShortcuts.ts`

### Ownership

| Concern | Owner |
|---------|--------|
| Built-in hotkeys (F2, Escape, F11, PIN digits, wedge Enter) | Register app code (fixed) |
| Touch keyboard show/hide | Session UI (`useVirtualKeyboard`) — not persisted |
| Keyboard-wedge scan gap / min length / suffix | Fixed in `BarcodeWedge.tsx` |
| Shared Business Pro shortcut map | **Not applicable** — no API or shared type |
| Grocery department keys / scale barcodes | Business Pro module settings (Screen 06) — linked, not edited here |

### What the screen shows

- Live physical / touch keyboard status and active layout.
- Visual QWERTY map highlighting keys from the profile-filtered built-in catalog (counts = catalog length).
- Searchable, paginated read-only shortcut DataTable.
- Barcode wedge facts (50 ms gap, min 4 chars, Enter) and honesty that editable delay/suffix/numpad prefs are unavailable.
- Touch keyboard toggle (session only) and PIN keypad facts.
- Ownership footer: **Register-local** / shared sync **Not applicable**. No Save / Discard / fake Synced with Business Pro for hotkeys.

### Tests run

```bash
pnpm exec vitest run src/features/settings/keyboardShortcuts.test.ts src/features/settings/settingsKeyboardShortcuts.test.tsx --reporter=dot
pnpm exec tsc -p tsconfig.json --noEmit
```

### Limitations / deliberate non-inventions

- No custom shortcut editor, restore-defaults, or SQLite shortcut prefs.
- No Business Pro bidirectional sync of hotkeys.
- No editable scan delay, Tab suffix, quantity mode, or Enter-key-action settings.
- Catalog mirrors current hardcoded listeners; listeners were not centralized in this pass.
- Manual zoom screenshots were not captured in this pass.

## Screen 21 — Updates

Status: **PASSED WITH LIMITATIONS**

Route: `#/settings/updates` · Panel: `UpdatesPanel` (`data-settings-updates`)  
Alias: `#/settings/downloads` → `updates`

### Updater architecture (existing — not a second mechanism)

| Layer | Path |
|---|---|
| Feed | `GET {api_base_url}/api/v1/downloads/latest.json` |
| Rust | `apps/desktop/src-tauri/src/updates.rs` — background watch, SHA-256 verify, silent NSIS `/S` |
| Commands | `check_app_update`, `check_app_update_status`, `install_app_update` |
| Global prompt | `UpdatePrompt` (app root) — still mounts for push offers |
| Signing | CI Authenticode via `sign-pos.ps1` when thumbprint set; till verifies **SHA-256** from the feed |

### What Screen 21 shows (real only)

- Current / installed package version (`useAppVersion` + Tauri package version from check report)
- Check Now → structured `UpdateCheckReport` (`up_to_date` / `available` / `offline` / `not_activated` / `error`)
- Download & Install only when feed reports a newer version; explicit confirm; progress via `update-progress`
- Platform preference facts as **disabled** informational switches (auto-check on, background download off, confirm install on)
- Component probes: desktop/engine bundled version; sync/print/SQLite/API health from live commands
- Release notes only from feed `notes` (often null → honesty copy)
- History honesty: no register installer history table; no fake rollback

### Deliberate non-inventions

- No Tauri updater plugin; no local SQLite update preferences / channel / time-window editors
- No fabricated changelog or history rows; no production signing key generation
- No force-restart without confirmation

### Evidence

| Check | Result |
|---|---|
| Desktop Vitest `updatesSettings` + `settingsUpdates` | Passed in this pass |
| `pnpm exec tsc -p tsconfig.json --noEmit` | Passed in this pass |
| `cargo test --lib updates::` | Passed in this pass |
| Physical signed-installer install on a till | **NOT RUN** |
| Zoom screenshots 100–200% | **NOT CAPTURED** |
| Production deploy | Not performed |

### Limitations

- Feed `notes` frequently empty. Authenticode is CI-side; register verifies checksum only.
- Interrupted download resume is not supported. Active-sale lock is confirmation copy only.

## Out of scope

- Redesign of remaining settings section pages (including Workflows)
- Production deployment
- Historical invoice recalculation or automatic price multiplication
- Inventing unsupported tax rates, till rules, inventory settings, export formats, tenant 2FA/SMS/password-expiry controls, custom hotkey editors, modules, subscription SKUs, OAuth/ERP connectors, notification rules CRUD, messaging/Reach POS writes, or other paths that contradict ownership
