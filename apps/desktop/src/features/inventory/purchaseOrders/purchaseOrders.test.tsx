import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { PurchaseOrder } from "../api";
import { PurchaseOrdersPageHeader } from "./PurchaseOrdersPageHeader";
import { PurchaseOrderNumberCell, PurchaseOrderReceivedCell } from "./PurchaseOrderRow";
import { PurchaseOrderStatusBadge } from "./PurchaseOrderStatusBadge";
import {
  EMPTY_PO_FILTERS,
  canCancel,
  canPlace,
  canReceive,
  filterPurchaseOrders,
  purchaseOrderPageCopy,
  purchaseOrdersApplicable,
  purchaseOrdersForActiveProfile,
  receivedProgress,
  statusLabel,
} from "./purchaseOrderMetrics";

const draft: PurchaseOrder = {
  id: "po-1",
  number: "PO-000548",
  supplier_name: "Al Barakah Trading",
  destination_store_id: "s1",
  destination_store_name: "Main",
  status: "draft",
  notes: "",
  expected_at: "2026-02-01",
  ordered_at: null,
  received_at: null,
  created_at: "2026-01-20T10:00:00Z",
  total_cost_cents: 12500,
  lines: [
    {
      id: "l1",
      product_id: "p1",
      sku: "ITM-1",
      name: "Tomato",
      quantity_ordered: 10,
      quantity_received: 0,
      unit_cost_cents: 100,
    },
  ],
  receipts: [],
};

const partial: PurchaseOrder = {
  ...draft,
  id: "po-2",
  number: "PO-000549",
  supplier_name: "Gulf Foods LLC",
  status: "partially_received",
  lines: [
    {
      id: "l2",
      product_id: "p1",
      name: "Tomato",
      quantity_ordered: 8,
      quantity_received: 4,
      unit_cost_cents: 100,
    },
  ],
};

describe("purchase order profile scoping", () => {
  it("fails closed when the profile snapshot is unavailable", () => {
    expect(purchaseOrdersForActiveProfile([draft], "grocery", false)).toEqual([]);
    expect(purchaseOrdersApplicable("not-a-profile")).toBe(false);
    expect(purchaseOrdersApplicable("pharmacy")).toBe(true);
    expect(purchaseOrdersForActiveProfile([draft], "restaurant", true)).toHaveLength(1);
  });
});

describe("purchase order filters and lifecycle helpers", () => {
  it("filters by search and status", () => {
    expect(filterPurchaseOrders([draft, partial], "barakah", EMPTY_PO_FILTERS).map((row) => row.id)).toEqual(["po-1"]);
    expect(
      filterPurchaseOrders([draft, partial], "", { status: "partially_received" }).map((row) => row.id),
    ).toEqual(["po-2"]);
    expect(receivedProgress(partial)).toEqual({ ordered: 8, received: 4, percent: 50 });
    expect(canPlace(draft)).toBe(true);
    expect(canReceive(partial)).toBe(true);
    expect(canCancel(partial)).toBe(false);
    expect(statusLabel("partially_received")).toBe("Partially received");
    expect(purchaseOrderPageCopy("pharmacy", false).title).toBe("Receiving");
  });
});

describe("purchase order building blocks", () => {
  it("renders header, number, status and progress", () => {
    expect(
      renderToStaticMarkup(
        <PurchaseOrdersPageHeader
          title="Purchase Orders"
          subtitle="Create and manage purchase orders."
          canAdd
          online
          onAdd={() => undefined}
        />,
      ),
    ).toContain("New Purchase Order");
    expect(renderToStaticMarkup(<PurchaseOrderNumberCell number="PO-000548" />)).toContain("PO-000548");
    expect(renderToStaticMarkup(<PurchaseOrderStatusBadge status="ordered" />)).toContain("Ordered");
    expect(renderToStaticMarkup(<PurchaseOrderReceivedCell order={partial} />)).toContain("4 / 8");
  });
});
