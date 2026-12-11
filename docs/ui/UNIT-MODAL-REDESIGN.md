# New/Edit Unit Modal Redesign

Status: **PASSED WITH LIMITATIONS**

Surface: Desktop POS (`apps/desktop`) — Units tab create/edit modal only.

## Scope

Redesign the **New Unit / Edit Unit** modal to match the generated card layout (header, Unit Details, Measurement & Conversion, Additional Details, sticky Cancel / Save Unit footer) while preserving the canonical pack UoM API shared with Business Pro.

## Component paths

| Component | Path |
|---|---|
| `UnitModalShell` | `apps/desktop/src/features/inventory/units/unitModal/UnitModalShell.tsx` |
| `UnitModalHeader` | `…/unitModal/UnitModalHeader.tsx` |
| `UnitModalFooter` | `…/unitModal/UnitModalFooter.tsx` |
| `UnitDetailsForm` | `…/unitModal/UnitDetailsForm.tsx` |
| `UnitCodeField` | `…/unitModal/UnitCodeField.tsx` |
| `UnitNameField` | `…/unitModal/UnitNameField.tsx` |
| `UnitSymbolField` | `…/unitModal/UnitSymbolField.tsx` |
| `UnitStatusSwitch` | `…/unitModal/UnitStatusSwitch.tsx` |
| `UnitMeasurementSelector` | `…/unitModal/UnitMeasurementSelector.tsx` |
| `UnitBaseSelector` | `…/unitModal/UnitBaseSelector.tsx` |
| `UnitConversionEditor` | `apps/desktop/src/features/inventory/units/UnitConversionEditor.tsx` |
| `UnitConversionPreview` | `…/unitModal/UnitConversionPreview.tsx` |
| `UnitMeasurementSection` | `…/unitModal/UnitMeasurementSection.tsx` |
| `UnitAdditionalDetails` | `…/unitModal/UnitAdditionalDetails.tsx` |
| Form host | `apps/desktop/src/features/inventory/units/UnitFormModal.tsx` |
| Helpers | `apps/desktop/src/features/inventory/units/unitMetrics.ts` |

## Layout

1. Centered modal shell (Addon-style), not the old right drawer  
2. Sticky header — icon, New/Edit Unit, subtitle, close  
3. **Unit Details** — code, name, symbol/short name, status switch (locked Active on create)  
4. **Measurement & Conversion** — Piece/Count + base Piece (read-only), pieces-per-unit editor, live `1 Case = 24 Pieces` preview  
5. **Additional Details** — integrity copy; product usage when editing  
6. Sticky footer — Cancel + Save Unit  

## Behaviour preserved

| Action | Payload |
|---|---|
| Create | `POST /api/v1/units` → `{ code, name, short_name, factor }` |
| Edit | `PATCH /api/v1/units/{id}` → `{ name, short_name, is_active }` |
| Factor / code | Immutable after create |
| Pack rule | Integer factor 2…100_000; base always PIECE |
| Code normalize | Upper snake (`case 24` → `CASE_24`) matching API validator |
| Online | Writes require live connection; catalogue sync after save (panel) |
| Profile | Pharmacy omits Units tab (`unitsApplicable`); no business-type selector |

## Conversion integrity

- Single conversion engine: existing `uom_service` / integer factor to PIECE  
- No weight/volume dimensional graph in this modal (weighed goods use product `sold_by_weight`)  
- Preview only when factor parses as a positive integer  
- Deactivate blocked server-side when products still list the pack (`unit_in_use`)  

## Synchronization

Business Pro remains authoritative for unit catalogue writes. POS continues to use `/api/v1/units` and `requestCatalogueSync()` after save. No separate unit SQLite table or second sync engine.

## Test evidence

| Check | Result |
|---|---|
| Desktop `units.test.tsx` | **6 passed** |
| `pnpm exec tsc -p tsconfig.json --noEmit` (desktop) | **Passed** (exit 0) |
| API `test_units.py` | Existing pack/create/deactivate coverage (not re-authored) |

```bash
cd apps/desktop && pnpm exec vitest run src/features/inventory/units/units.test.tsx --reporter=dot
cd apps/desktop && pnpm exec tsc -p tsconfig.json --noEmit
```

## Limitations

- **Description** is not on `UnitCreate` / `UnitUpdate` — Additional Details explains integrity instead of a fake persisted textarea  
- **Measurement type** UI is fixed to Piece / Count (no Weight/Volume API)  
- **Status** on create is display-only Active (API creates active packs)  
- Offline unit list/CRUD remains online-gated as before  
- Units list/table redesign was out of scope  
- No production deploy  

## Screenshots

Reference mock: generated New Unit modal (Unit Details / Measurement & Conversion / Additional Details). Live POS uses the same section cards with pack-only fields.
