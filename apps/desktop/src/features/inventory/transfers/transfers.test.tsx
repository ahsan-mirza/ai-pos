import type { StockTransfer } from "@ai-pos/shared-types";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TransferStatusBadge } from "./TransferStatusBadge";
import { TransfersPageHeader } from "./TransfersPageHeader";
import { TransferRouteCell } from "./TransferRow";
import {
  EMPTY_TRANSFER_FILTERS,
  buildShipPayload,
  canCancel,
  canReceive,
  canShip,
  filterTransfers,
  lineCount,
  totalQuantity,
  transferPageCopy,
  transferStatusLabel,
  transfersApplicable,
  transfersForActiveProfile,
} from "./transferMetrics";

const sample: StockTransfer = {
  id: "t1",
  number: "TR-000128",
  source_store_id: "s1",
  source_store_code: "MAIN",
  source_store_name: "Main Store",
  destination_store_id: "s2",
  destination_store_code: "DXB",
  destination_store_name: "Branch - Dubai",
  status: "requested",
  note: "Weekly restock",
  requested_by_name: "Ahsan Mirza",
  shipped_by_name: null,
  received_by_name: null,
  created_at: "2026-12-10T11:24:00Z",
  shipped_at: null,
  received_at: null,
  lines: [
    {
      id: "l1",
      product_id: "p1",
      sku: "SKU-1",
      name: "Widget",
      is_serialized: false,
      quantity: 10,
    },
    {
      id: "l2",
      product_id: "p2",
      sku: "SKU-2",
      name: "Phone",
      is_serialized: true,
      quantity: 2,
    },
  ],
  serials: [],
};

describe("transfer profile scoping", () => {
  it("fails closed when profile unavailable", () => {
    expect(transfersForActiveProfile([sample], "grocery", false)).toEqual([]);
    expect(transfersApplicable("grocery")).toBe(true);
  });

  it("returns transfers for a verified profile", () => {
    expect(transfersForActiveProfile([sample], "electronics_wholesale", true)).toHaveLength(1);
  });
});

describe("transfer filters and metrics", () => {
  it("filters by search and status", () => {
    expect(filterTransfers([sample], "TR-000128", EMPTY_TRANSFER_FILTERS).map((row) => row.id)).toEqual(["t1"]);
    expect(
      filterTransfers([sample], "", { ...EMPTY_TRANSFER_FILTERS, status: "in_transit" }),
    ).toHaveLength(0);
    expect(lineCount(sample)).toBe(2);
    expect(totalQuantity(sample)).toBe(12);
    expect(transferStatusLabel("in_transit")).toBe("In transit");
    expect(transferPageCopy("cafe", true).itemLabel).toBe("Ingredient");
  });

  it("gates lifecycle actions and builds ship payload", () => {
    expect(canShip(sample)).toBe(true);
    expect(canReceive(sample)).toBe(false);
    expect(canCancel(sample)).toBe(true);
    const ship = buildShipPayload(sample, { l2: "356938035643809, ABC123" });
    expect(ship.serial_lines).toHaveLength(1);
    expect(ship.serial_lines[0]?.transfer_line_id).toBe("l2");
    expect(ship.serial_lines[0]?.serials[0]?.kind).toBe("imei");
    expect(ship.serial_lines[0]?.serials[1]?.kind).toBe("serial");
  });
});

describe("transfer building blocks", () => {
  it("renders header, route and status", () => {
    expect(
      renderToStaticMarkup(
        <TransfersPageHeader
          title="Transfers"
          subtitle="Move stock between locations."
          canAdd
          online
          onAdd={() => undefined}
        />,
      ),
    ).toContain("New Transfer");
    expect(renderToStaticMarkup(<TransferRouteCell transfer={sample} />)).toContain("Main Store");
    expect(renderToStaticMarkup(<TransferStatusBadge status="in_transit" />)).toContain("In transit");
    expect(renderToStaticMarkup(<TransferStatusBadge status="received" />)).toContain("Received");
  });
});
