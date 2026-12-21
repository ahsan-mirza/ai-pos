# Supplier Add/Edit Modal Redesign

Status: **PASSED** (canonical fields only; unsupported design fields are omitted or empty states)

Surfaces:

- POS desktop: Customers → Suppliers → Add / Edit (`SupplierFormModal`)
- Business Pro web: Payables → Suppliers → Add / Edit / Statement → Edit supplier

## Scope

Redesigned Add Supplier and Edit Supplier into a shared tabbed modal aligned with the generated visual reference: rounded white shell, orange-accent section icons, compact tabs (General / Commercial / Tax & Compliance / Notes & Files), two-column general layout, sticky footer with Cancel + primary save and optional **Add another supplier**.

Both apps use the same canonical supplier contract (`SupplierCreate` / `SupplierUpdate` / payables balance row) and the same draft validation (`supplierDraft` mirrors desktop ↔ web).

**Preserved:** `POST/PUT /api/v1/payables/suppliers`, desktop inventory supplier create fallback on 403, code auto-assign on create (read-only after), TRN pattern from API (`^\d{15}?$`), payment terms / lead time / MOQ / pack size, active flag, unsaved-change confirm, disabled double-submit while busy.

**Not changed:** Payables bills/payments UI beyond Edit wiring, purchase orders, credit ledger / opening balances, tenant tax registration, production deploy. No second POS-only supplier store.

## Component map

### Desktop (POS)

| Component | Path |
|---|---|
| `SupplierFormModal` | [`apps/desktop/src/features/suppliers/supplierModal/SupplierFormModal.tsx`](../../apps/desktop/src/features/suppliers/supplierModal/SupplierFormModal.tsx) |
| `SupplierModalShell` | [`…/SupplierModalShell.tsx`](../../apps/desktop/src/features/suppliers/supplierModal/SupplierModalShell.tsx) |
| `SupplierModalHeader` | [`…/SupplierModalHeader.tsx`](../../apps/desktop/src/features/suppliers/supplierModal/SupplierModalHeader.tsx) |
| `SupplierModalTabs` | [`…/SupplierModalTabs.tsx`](../../apps/desktop/src/features/suppliers/supplierModal/SupplierModalTabs.tsx) |
| `SupplierDetailsSection` | [`…/SupplierDetailsSection.tsx`](../../apps/desktop/src/features/suppliers/supplierModal/SupplierDetailsSection.tsx) |
| `SupplierContactSection` | [`…/SupplierContactSection.tsx`](../../apps/desktop/src/features/suppliers/supplierModal/SupplierContactSection.tsx) |
| `SupplierAddressSection` | [`…/SupplierAddressSection.tsx`](../../apps/desktop/src/features/suppliers/supplierModal/SupplierAddressSection.tsx) |
| `SupplierCommercialSection` | [`…/SupplierCommercialSection.tsx`](../../apps/desktop/src/features/suppliers/supplierModal/SupplierCommercialSection.tsx) |
| `SupplierTaxSection` | [`…/SupplierTaxSection.tsx`](../../apps/desktop/src/features/suppliers/supplierModal/SupplierTaxSection.tsx) |
| `SupplierNotesEditor` | [`…/SupplierNotesEditor.tsx`](../../apps/desktop/src/features/suppliers/supplierModal/SupplierNotesEditor.tsx) |
| `SupplierField` / section chrome | [`…/SupplierField.tsx`](../../apps/desktop/src/features/suppliers/supplierModal/SupplierField.tsx) |
| `SupplierValidationSummary` | [`…/SupplierValidationSummary.tsx`](../../apps/desktop/src/features/suppliers/supplierModal/SupplierValidationSummary.tsx) |
| `SupplierModalFooter` | [`…/SupplierModalFooter.tsx`](../../apps/desktop/src/features/suppliers/supplierModal/SupplierModalFooter.tsx) |
| `SupplierStatusControl` | [`…/SupplierStatusControl.tsx`](../../apps/desktop/src/features/suppliers/supplierModal/SupplierStatusControl.tsx) |
| `SupplierSyncStatus` | [`…/SupplierSyncStatus.tsx`](../../apps/desktop/src/features/suppliers/supplierModal/SupplierSyncStatus.tsx) |
| Draft + validators | [`…/supplierDraft.ts`](../../apps/desktop/src/features/suppliers/supplierModal/supplierDraft.ts) |
| Re-export | [`DirectoryForms.tsx`](../../apps/desktop/src/features/restaurant/DirectoryForms.tsx) |

Shared reuse: `PhoneField`, `focusFirstInvalid`, `retailCall`, design tokens / rem `h-11` controls.

### Business Pro (web)

| Component | Path |
|---|---|
| `SupplierFormModal` | [`apps/web/src/features/suppliers/SupplierFormModal.tsx`](../../apps/web/src/features/suppliers/SupplierFormModal.tsx) |
| Draft + validators | [`apps/web/src/features/suppliers/supplierDraft.ts`](../../apps/web/src/features/suppliers/supplierDraft.ts) |
| Wiring | [`PayablesPage.tsx`](../../apps/web/src/features/payables/PayablesPage.tsx) (Add, Edit, Statement → Edit) |

Shared reuse: `Modal`, `TextField`, `Toggle`, `PhoneField`, `apiPost` / `apiPut`.

## Canonical fields implemented

| Field | API | UI |
|---|---|---|
| `name` | required | General — Supplier name |
| `code` | server-assigned | General — read-only (auto placeholder on create) |
| `contact_name` | optional | General — Contact person |
| `phone` | optional | General — PhoneField |
| `email` | optional | General — Email |
| `address` | optional single string | General — Address (city/emirate/postal not separate columns) |
| `payment_terms_days` | 0–365 | Commercial — Credit terms (days) |
| `lead_time_days` | optional | Commercial |
| `moq` | optional | Commercial — Minimum order qty |
| `pack_size` | optional | Commercial |
| `trn` | optional 15 digits | Tax — when VAT registered |
| `is_active` | boolean | General — Active toggle |

Local-only UI: `vatRegistered` drives whether TRN is required; cleared TRN when Not registered. **Not** a tax-authority verification result.

## Intentionally omitted (unsupported by schema/API)

| Requested UI | Reason |
|---|---|
| Postal / geo coordinates | Street + city/state/country only |
| Opening payable balance | Use bills & payments; credit limit is a soft ceiling only |
| Bank / remittance details | No bank fields; would expose protected data if invented |
| Multiple contacts | Single `contact_name` (+ position) only |
| File attachments | No supplier document endpoints — Notes tab empty state for files |
| Grocery/restaurant category seeds | Generic category list only (Goods, Services, …) |
| Offline Pending Sync queue | Unlike expenses, supplier writes are live API only (`SupplierSyncStatus` states this) |
| Stale revision / ETag conflict UI | API does not expose supplier revision tokens yet |

## Business-type awareness

Supplier identity and purchasing fields shown are the **common** canonical set: name, entity type, trading name, contact + position, structured address, credit terms/limit, payment-term presets, lead time, MOQ, pack size, category, notes, TRN / VAT registered, active. Category options are generic — not grocery/restaurant profile seeds. Active POS business profile is never switched from this form.

## Validation and permissions

- Client: required name (2–120), phone/email shared validators, TRN 15 digits when registered, terms/lead 0–365, MOQ/pack ≥ 1, credit limit money format.
- Server: same TRN pattern and field bounds via payables/batches schemas; field errors mapped back onto the draft.
- Desktop create: prefers `POST /api/v1/payables/suppliers`; on 403 falls back to `POST /api/v1/inventory/suppliers` with the same body.
- Edit preserves canonical supplier id; never posts create on update.
- Unsaved discard confirm; busy disables save; form values kept after validation/network errors.

## Bidirectional synchronization

| Direction | Evidence |
|---|---|
| Business Pro → POS | Suppliers listed/edited via shared payables APIs; POS directory reload after save |
| POS → Business Pro | Desktop `retailCall` PUT/POST to same `/api/v1/payables/suppliers` (inventory create fallback) |
| IDs | Canonical `id` / `supplier_id` preserved on edit; server assigns `code` on create |
| Offline | No supplier offline draft queue — sync note in modal is truthful |

## Layout

- Large rounded white modal, sticky header + tabs + footer, one scroll body
- General: two columns on `lg+` (details+contact | address); Commercial/Tax two fields per row on `sm+`
- Touch targets `h-11` (≈44px); rem spacing; stacks on narrow widths
- Add vs Edit: same chrome; title/primary CTA change by mode

## Screenshots / reference

![Add Supplier modal reference](./assets/supplier-add-edit-modal-reference.jpg)

## Test evidence

| Check | Result |
|---|---|
| Desktop Vitest `supplierModal/supplierDraft.test.ts` | **2 passed** |
| Web Vitest `features/suppliers/supplierDraft.test.ts` | **2 passed** |
| `pnpm exec tsc -p apps/desktop/tsconfig.json --noEmit` | **clean** |
| `pnpm exec tsc -p apps/web/tsconfig.json --noEmit` | **clean** |

## Remaining limitations

- Notes & Files is an honest empty state until supplier attachments exist on the API.
- Address remains a single free-text field; country-aware emirate/postal selectors are not inventable without schema.
- TRN length rule matches current API (15 digits) — not a full multi-country tax-ID engine.
- No offline supplier draft / conflict revision UI until the backend provides those contracts.
