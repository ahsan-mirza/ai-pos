import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { UnitRow } from "../api";
import { UnitStatusBadge } from "./UnitStatusBadge";
import { UnitSymbol } from "./UnitSymbol";
import { UnitTypeBadge } from "./UnitTypeBadge";
import { UnitsPageHeader } from "./UnitsPageHeader";
import { UnitRowIdentity } from "./UnitRow";
import {
  UnitBaseSelector,
  UnitConversionPreview,
  UnitDetailsForm,
  UnitMeasurementSelector,
  UnitModalFooter,
  UnitModalHeader,
  UnitStatusSwitch,
} from "./unitModal";
import {
  EMPTY_UNIT_FILTERS,
  filterUnits,
  normalizeUnitCode,
  unitConversionLabel,
  unitConversionPreview,
  unitPageCopy,
  unitsApplicable,
  unitsForActiveProfile,
  validateUnitCode,
  validateUnitFactor,
} from "./unitMetrics";

const piece = {
  id: "u-piece",
  code: "PIECE",
  name: "Piece",
  short_name: "Pcs",
  factor: 1,
  is_system: true,
  is_active: true,
  products: 126,
} as UnitRow;

const case24 = {
  id: "u-case",
  code: "CASE_24",
  name: "Case of 24",
  short_name: "Case",
  factor: 24,
  is_system: false,
  is_active: true,
  products: 0,
} as UnitRow;

const inactive = {
  id: "u-off",
  code: "BAG_6",
  name: "Bag of 6",
  short_name: "Bag",
  factor: 6,
  is_system: false,
  is_active: false,
  products: 3,
} as UnitRow;

describe("unit profile scoping", () => {
  it("fails closed when unavailable or not applicable", () => {
    expect(unitsForActiveProfile([piece], "grocery", false)).toEqual([]);
    expect(unitsApplicable("pharmacy")).toBe(false);
    expect(unitsForActiveProfile([piece], "pharmacy", true)).toEqual([]);
    expect(unitsApplicable("cafe")).toBe(true);
  });

  it("returns tenant units for a verified applicable profile", () => {
    expect(unitsForActiveProfile([piece, case24], "electronics_wholesale", true)).toHaveLength(2);
  });
});

describe("unit filters and conversion", () => {
  it("filters by search, status and usage", () => {
    expect(filterUnits([piece, case24, inactive], "case", EMPTY_UNIT_FILTERS).map((row) => row.code)).toEqual([
      "CASE_24",
    ]);
    expect(filterUnits([piece, case24, inactive], "", { ...EMPTY_UNIT_FILTERS, activity: "system" }).map((row) => row.code)).toEqual([
      "PIECE",
    ]);
    expect(filterUnits([piece, case24, inactive], "", { ...EMPTY_UNIT_FILTERS, usage: "empty" }).map((row) => row.code)).toEqual([
      "CASE_24",
    ]);
  });

  it("labels pack conversion to base PIECE and validates factors", () => {
    expect(unitConversionLabel(piece)).toBe("1 pc (Base)");
    expect(unitConversionLabel(case24)).toBe("24 pc");
    expect(unitConversionPreview("Case", "Case of 24", "24")).toBe("1 Case = 24 Pieces");
    expect(unitConversionPreview("", "Piece", "1")).toBe("1 Piece = 1 Piece (base)");
    expect(validateUnitFactor("1")).toMatch(/at least 2/i);
    expect(validateUnitFactor("24")).toBeNull();
    expect(validateUnitCode("case-24")).toBeNull();
    expect(normalizeUnitCode("case 24")).toBe("CASE_24");
    expect(validateUnitCode("1BAD")).toMatch(/starting with a letter/i);
    expect(unitPageCopy("cafe", true).subtitle).toMatch(/pieces/i);
  });
});

describe("unit building blocks", () => {
  it("renders header, identity, symbol, type and status", () => {
    expect(
      renderToStaticMarkup(
        <UnitsPageHeader
          title="Units"
          subtitle="Manage sell packs used for products and stock."
          canAdd
          online
          onAdd={() => undefined}
        />,
      ),
    ).toContain("New Unit");
    expect(renderToStaticMarkup(<UnitRowIdentity unit={case24} />)).toContain("Case of 24");
    expect(renderToStaticMarkup(<UnitSymbol shortName="Pcs" code="PIECE" />)).toContain("Pcs");
    expect(renderToStaticMarkup(<UnitTypeBadge factor={1} />)).toContain("Count");
    expect(renderToStaticMarkup(<UnitTypeBadge factor={24} />)).toContain("Pack");
    expect(renderToStaticMarkup(<UnitStatusBadge active system />)).toContain("System");
    expect(renderToStaticMarkup(<UnitStatusBadge active={false} />)).toContain("Inactive");
  });

  it("renders unit modal chrome and conversion preview", () => {
    expect(
      renderToStaticMarkup(
        <UnitModalHeader title="New Unit" description="Create a measurement unit for items and stock" onClose={() => undefined} />,
      ),
    ).toContain("New Unit");
    expect(
      renderToStaticMarkup(<UnitModalFooter busy={false} canSave onCancel={() => undefined} />),
    ).toContain("Save Unit");
    expect(renderToStaticMarkup(<UnitMeasurementSelector />)).toContain("Piece / Count");
    expect(renderToStaticMarkup(<UnitBaseSelector />)).toContain("Piece");
    expect(renderToStaticMarkup(<UnitConversionPreview symbol="Case" name="Case of 24" factor="24" />)).toContain(
      "1 Case = 24 Pieces",
    );
    expect(renderToStaticMarkup(<UnitStatusSwitch checked onChange={() => undefined} />)).toContain("Active");
    expect(
      renderToStaticMarkup(
        <UnitDetailsForm
          creating
          code="CASE_24"
          name="Case of 24"
          shortName="Case"
          active
          onCodeChange={() => undefined}
          onNameChange={() => undefined}
          onShortNameChange={() => undefined}
          onActiveChange={() => undefined}
        />,
      ),
    ).toContain("Unit Details");
  });
});
