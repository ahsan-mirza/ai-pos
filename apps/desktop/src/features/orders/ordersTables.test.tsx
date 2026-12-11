import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Order } from "@ai-pos/shared-types";
import { OrderNumberBadge, formatOrderNumber } from "./OrderNumberBadge";
import { OrdersTablesHeader } from "./OrdersTablesHeader";
import { TableStatusBadge } from "./TableStatusBadge";
import { TableOccupancyIndicator } from "./TableOccupancyIndicator";
import { UnassignedOrderCard } from "./UnassignedOrderCard";
import { minutesSince, orderKitchenLabel, serviceTypeLabel, tabKitchen } from "./orderMetrics";

function sampleOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: "o1",
    number: 42,
    display_tag: null,
    name: null,
    store_id: "s1",
    table_id: null,
    table_label: null,
    service_type: "TAKEAWAY",
    covers: 1,
    opened_at: new Date(Date.now() - 5 * 60_000).toISOString(),
    opened_by: "u1",
    opened_by_name: "Ahsan",
    open_cents: 600,
    bill_requested_at: null,
    channel_id: null,
    channel_name: null,
    channel_status: null,
    external_ref: null,
    delivery_status: null,
    payment_state: "UNPAID",
    payment_arrangement: null,
    rider_id: null,
    cod_expected_cents: null,
    cod_collected_cents: null,
    cod_handed_cents: null,
    items: [
      {
        id: "i1",
        product_id: "p1",
        product_name: "Daal Channa",
        quantity: 1,
        unit_price_cents: 600,
        modifiers: [],
        components: [],
        seat: null,
        note: null,
        sent_at: null,
        voided_at: null,
        void_reason: null,
        paid_sale_id: null,
        kitchen_status: null,
        source_item_id: null,
        price_option_id: null,
        price_option_name: null,
        skip_recipe: false,
      },
    ],
    ...overrides,
  } as Order;
}

describe("OrderNumberBadge", () => {
  it("renders a dominant order number for KDS and waiting displays", () => {
    const html = renderToStaticMarkup(<OrderNumberBadge number={7} size="lg" />);
    expect(html).toContain("#7");
    expect(html).toContain("Order number for kitchen and customer waiting displays");
    expect(formatOrderNumber(7)).toBe("#7");
    expect(formatOrderNumber(null)).toBe("");
  });
});

describe("Orders & Tables presentational pieces", () => {
  it("shows header copy that mentions order-number tracking", () => {
    const html = renderToStaticMarkup(<OrdersTablesHeader />);
    expect(html).toContain("Orders &amp; Tables");
    expect(html).toContain("order number");
  });

  it("maps table statuses to Available / Occupied labels", () => {
    expect(renderToStaticMarkup(<TableStatusBadge status="free" />)).toContain("Available");
    expect(renderToStaticMarkup(<TableStatusBadge status="ordered" />)).toContain("Occupied");
  });

  it("shows occupancy against capacity", () => {
    expect(renderToStaticMarkup(<TableOccupancyIndicator covers={2} seats={4} />)).toContain("2 / 4");
  });

  it("surfaces order number on unassigned tabs", () => {
    const html = renderToStaticMarkup(
      <UnassignedOrderCard
        order={sampleOrder()}
        currency="AED"
        selected={false}
        kitchenPhase={null}
        serviceLabel="Takeaway"
        elapsedMinutes={5}
        onClick={() => undefined}
      />,
    );
    expect(html).toContain("#42");
    expect(html).toContain("Takeaway");
  });
});

describe("orderMetrics", () => {
  it("labels kitchen and service types without inventing status", () => {
    const draft = sampleOrder();
    expect(orderKitchenLabel(draft)).toBe("New");
    expect(tabKitchen(draft)).toBeNull();
    expect(serviceTypeLabel(draft)).toBe("Takeaway");
  });

  it("ignores invalid future timestamps for elapsed minutes", () => {
    expect(minutesSince(null)).toBe(0);
    expect(minutesSince("not-a-date")).toBe(0);
    expect(minutesSince(new Date(Date.now() + 3_600_000).toISOString())).toBe(0);
  });
});
