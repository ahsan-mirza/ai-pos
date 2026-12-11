import { MovementType } from "@ai-pos/shared-types";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { MovementRow } from "../api";
import { AdjustmentDirectionBadge } from "./AdjustmentDirectionBadge";
import { AdjustmentStatusBadge } from "./AdjustmentStatusBadge";
import { StockAdjustmentsPageHeader } from "./StockAdjustmentsPageHeader";
import { StockAdjustmentRowIdentity } from "./StockAdjustmentRow";
import {
  EMPTY_ADJUSTMENT_FILTERS,
  adjustmentPageCopy,
  adjustmentsApplicable,
  adjustmentsForActiveProfile,
  filterAdjustments,
  isManualAdjustmentMovement,
  shortReference,
} from "./adjustmentMetrics";

const increase: MovementRow = {
  id: "mov-1",
  product_id: "p1",
  sku: "ITM-10024",
  product_name: "Fresh Tomato",
  store_id: "s1",
  store_code: "MAIN",
  movement_type: MovementType.AuditAdjustment,
  quantity: 10,
  quantity_after: 40,
  reference_type: "manual_adjustment",
  reference_id: "123e4567-e89b-12d3-a456-426614174000",
  reason_code: "PHYSICAL_COUNT_AUDIT",
  user_name: "John Doe",
  note: "Shelf recount after delivery variance.",
  created_at: "2026-01-20T10:24:00Z",
};

const decrease: MovementRow = {
  id: "mov-2",
  product_id: "p2",
  sku: "ITM-10088",
  product_name: "Olive Oil",
  store_id: "s1",
  store_code: "MAIN",
  movement_type: MovementType.DamageShrinkage,
  quantity: -2,
  quantity_after: 8,
  reference_type: "manual_adjustment",
  reference_id: "223e4567-e89b-12d3-a456-426614174111",
  reason_code: "DAMAGED_OR_EXPIRED",
  user_name: "Jane Smith",
  note: "Bottle cracked in receiving.",
  created_at: "2026-01-19T09:00:00Z",
};

const sale: MovementRow = {
  ...increase,
  id: "mov-sale",
  movement_type: MovementType.SaleOut,
  reference_type: "sale",
  quantity: -1,
};

describe("adjustment profile scoping", () => {
  it("fails closed when unavailable or pharmacy", () => {
    expect(adjustmentsForActiveProfile([increase], "grocery", false)).toEqual([]);
    expect(adjustmentsApplicable("pharmacy")).toBe(false);
    expect(adjustmentsForActiveProfile([increase], "pharmacy", true)).toEqual([]);
    expect(adjustmentsApplicable("not-a-profile")).toBe(false);
  });

  it("keeps only manual adjustment ledger rows for verified profiles", () => {
    expect(isManualAdjustmentMovement(increase)).toBe(true);
    expect(isManualAdjustmentMovement(sale)).toBe(false);
    expect(adjustmentsForActiveProfile([increase, decrease, sale], "grocery", true)).toHaveLength(2);
    expect(adjustmentsApplicable("restaurant")).toBe(true);
  });
});

describe("adjustment filters and labels", () => {
  it("filters by search and direction", () => {
    expect(filterAdjustments([increase, decrease], "tomato", EMPTY_ADJUSTMENT_FILTERS).map((row) => row.id)).toEqual([
      "mov-1",
    ]);
    expect(
      filterAdjustments([increase, decrease], "", { ...EMPTY_ADJUSTMENT_FILTERS, direction: "decrease" }).map(
        (row) => row.id,
      ),
    ).toEqual(["mov-2"]);
    expect(shortReference(increase.reference_id)).toBe("ADJ-123E4567");
    expect(adjustmentPageCopy("cafe", true).itemLabel).toBe("Ingredient");
  });
});

describe("adjustment building blocks", () => {
  it("renders header, identity, direction and posted status", () => {
    expect(
      renderToStaticMarkup(
        <StockAdjustmentsPageHeader
          title="Stock Adjustments"
          subtitle="Record stock increases or decreases due to audit, damage, waste or other reasons."
          canAdd
          online
          onAdd={() => undefined}
        />,
      ),
    ).toContain("New Adjustment");
    expect(renderToStaticMarkup(<StockAdjustmentRowIdentity row={increase} />)).toContain("Fresh Tomato");
    expect(renderToStaticMarkup(<AdjustmentDirectionBadge quantity={10} />)).toContain("Increase");
    expect(renderToStaticMarkup(<AdjustmentDirectionBadge quantity={-2} />)).toContain("Decrease");
    expect(renderToStaticMarkup(<AdjustmentStatusBadge status="posted" />)).toContain("Posted");
  });
});
