import { Tags } from "lucide-react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { PriceListRow } from "../api";
import { priceListTableFilters } from "./PriceListFilterDrawer";
import { PriceListMetricCard } from "./PriceListMetricCard";
import {
  EMPTY_PRICE_LIST_FILTERS,
  effectiveListPriceCents,
  filterPriceLists,
  normalizeStatus,
  priceListMetrics,
} from "./priceListMetrics";
import { PriceListPreview } from "./PriceListPreview";
import { PriceListAvailabilitySwitch } from "./PriceListAvailabilitySwitch";
import { PriceListsPageHeader } from "./PriceListsPageHeader";
import { PriceListStatusBadge } from "./PriceListStatusBadge";

function list(partial: Partial<PriceListRow> & Pick<PriceListRow, "id" | "name">): PriceListRow {
  return {
    scope: "global",
    scope_id: null,
    is_active: true,
    valid_from: null,
    valid_to: null,
    status: "active",
    items: 0,
    priority: 0,
    ...partial,
  };
}

describe("priceListMetrics", () => {
  it("counts statuses from the full payload", () => {
    const rows = [
      list({ id: "1", name: "A", status: "active" }),
      list({ id: "2", name: "B", status: "scheduled" }),
      list({ id: "3", name: "C", status: "off", is_active: false }),
      list({ id: "4", name: "D", status: "expired" }),
    ];
    expect(priceListMetrics(rows)).toEqual({ total: 4, active: 1, scheduled: 1, inactive: 2 });
  });

  it("normalizes missing status from is_active", () => {
    expect(normalizeStatus(list({ id: "1", name: "A", status: undefined, is_active: false }))).toBe("off");
  });
});

describe("filterPriceLists", () => {
  const rows = [
    list({ id: "1", name: "Happy Hour", scope: "global", status: "active" }),
    list({ id: "2", name: "VIP", scope: "group", scope_id: "g1", scope_name: "VIP", status: "scheduled" }),
    list({ id: "3", name: "Branch", scope: "store", scope_id: "s1", status: "off", is_active: false }),
  ];

  it("filters by search and scope", () => {
    expect(filterPriceLists(rows, "vip", EMPTY_PRICE_LIST_FILTERS).map((row) => row.id)).toEqual(["2"]);
    expect(
      filterPriceLists(rows, "", { ...EMPTY_PRICE_LIST_FILTERS, scope: "store" }).map((row) => row.id),
    ).toEqual(["3"]);
  });

  it("treats inactive filter as off or expired", () => {
    expect(
      filterPriceLists(rows, "", { ...EMPTY_PRICE_LIST_FILTERS, status: "inactive" }).map((row) => row.id),
    ).toEqual(["3"]);
  });
});

describe("effectiveListPriceCents", () => {
  it("applies fixed price or percent discount", () => {
    expect(effectiveListPriceCents(1000, 800, null)).toBe(800);
    expect(effectiveListPriceCents(1000, null, 1000)).toBe(900);
    expect(effectiveListPriceCents(1000, null, null)).toBeNull();
  });
});

describe("priceListTableFilters", () => {
  it("builds filter drawer descriptors", () => {
    const filters = priceListTableFilters(
      EMPTY_PRICE_LIST_FILTERS,
      {
        stores: [{ id: "s1", name: "Bayrut" }],
        groups: [{ id: "g1", name: "VIP" }],
      },
      () => undefined,
    );
    expect(filters.map((filter) => filter.id)).toEqual(["scope", "status", "validFrom", "validTo", "store", "group"]);
  });
});

describe("presentational price list components", () => {
  it("renders header, metric, badge and preview", () => {
    const html = [
      renderToStaticMarkup(<PriceListsPageHeader branchLabel="bayrut · Cafe" onViewPos={() => undefined} />),
      renderToStaticMarkup(<PriceListMetricCard label="Active" value={4} icon={Tags} />),
      renderToStaticMarkup(<PriceListStatusBadge status="scheduled" />),
      renderToStaticMarkup(
        <PriceListPreview name="Latte" retailCents={1500} priceCents={1200} discountBps={null} currency="AED" />,
      ),
    ].join("\n");
    expect(html).toContain("Price Lists");
    expect(html).toContain("Active");
    expect(html).toContain("Scheduled");
    expect(html).toContain("Latte");
  });

  it("renders a horizontal button switch, not a checkbox", () => {
    const html = renderToStaticMarkup(
      <PriceListAvailabilitySwitch checked label="Availability for Happy Hour" onChange={() => undefined} />,
    );
    expect(html).toContain('role="switch"');
    expect(html).toContain('aria-checked="true"');
    expect(html).toContain("w-12");
    expect(html).toContain("h-7");
    expect(html).not.toContain('type="checkbox"');
  });
});
