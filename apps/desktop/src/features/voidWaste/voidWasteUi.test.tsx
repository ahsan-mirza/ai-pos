import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { VoidStatusBadge } from "./VoidStatusBadge";
import { WasteStatusBadge } from "./WasteStatusBadge";
import { VoidWasteMetricCards } from "./VoidWasteMetricCards";
import { VoidWastePageHeader } from "./VoidWastePageHeader";
import { VoidWasteTabs } from "./VoidWasteTabs";
import { buildVoidWasteKpis } from "./voidWasteMetrics";
import { filterRecords, mergeRecords, recordsFromVoids, recordsFromWaste } from "./voidWasteRecords";
import type { CancellationReport } from "./voidWasteApi";

const report: CancellationReport = {
  created_orders: 10,
  fully_cancelled: 2,
  partially_cancelled: 1,
  full_cancellation_rate: 0.2,
  partial_cancellation_rate: 0.1,
  cancelled_value_cents: 14200,
  customer_requested: 1,
  employee_initiated: 2,
  average_hours_to_cancel: 1,
  reasons: [{ code: "changed_mind", label: "Customer cancelled", count: 2 }],
  total: 3,
  rows: [
    {
      order_id: "o1",
      number: "INV-1",
      order_type: "Dine-In",
      full: true,
      reason_label: "Customer cancelled",
      initiator: "Ahsan",
      note: "Changed mind",
      cancelled_value_cents: 12500,
      employee_name: "Ahsan",
      employee_role: "Manager",
      cancelled_at: "2026-12-10T10:00:00Z",
    },
  ],
};

describe("Void & Waste presentational pieces", () => {
  it("renders header actions from the design", () => {
    const html = renderToStaticMarkup(
      <VoidWastePageHeader canExport canRecordWaste onExport={() => undefined} onRecordWaste={() => undefined} />,
    );
    expect(html).toContain("Void &amp; Waste");
    expect(html).toContain("Export");
    expect(html).toContain("Record Waste");
  });

  it("renders KPI cards without fabricated waste valuation", () => {
    const kpis = buildVoidWasteKpis(report, [], "AED");
    const html = renderToStaticMarkup(<VoidWasteMetricCards kpis={kpis} />);
    expect(html).toContain("Voided Orders");
    expect(html).toContain("Wasted Items");
    expect(html).toContain("Total Loss");
    expect(html).toContain("Void Rate");
    expect(html).toContain("Value not on ledger");
    expect(kpis.voidRatePct).toBe(20);
    expect(kpis.wastedValueCents).toBeNull();
  });

  it("renders type badges and tabs", () => {
    expect(renderToStaticMarkup(<VoidStatusBadge />)).toContain("Void");
    expect(renderToStaticMarkup(<WasteStatusBadge />)).toContain("Waste");
    const tabs = renderToStaticMarkup(
      <VoidWasteTabs tab="all" counts={{ all: 10, voids: 3, waste: 7 }} onChange={() => undefined} />,
    );
    expect(tabs).toContain("All Records");
    expect(tabs).toContain("(10)");
  });
});

describe("voidWasteRecords", () => {
  it("merges and filters void/waste records", () => {
    const voids = recordsFromVoids(report);
    const waste = recordsFromWaste([
      {
        id: "m1",
        product_id: "p1",
        sku: "SKU",
        product_name: "Milk",
        store_id: "s1",
        store_code: "MAIN",
        movement_type: "DAMAGE_SHRINKAGE",
        quantity: -2,
        quantity_after: 8,
        reference_type: "manual_adjustment",
        reference_id: "a1",
        reason_code: "SPOILAGE",
        user_name: "Alex",
        note: "Spoiled",
        created_at: "2026-12-11T08:00:00Z",
      },
    ]);
    const merged = mergeRecords(voids, waste);
    expect(merged).toHaveLength(2);
    expect(filterRecords(merged, { tab: "voids", query: "", reason: "" })).toHaveLength(1);
    expect(filterRecords(merged, { tab: "waste", query: "milk", reason: "" })[0]?.kind).toBe("waste");
  });
});
