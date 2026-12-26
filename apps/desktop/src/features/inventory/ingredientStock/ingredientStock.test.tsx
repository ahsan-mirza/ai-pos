import { ADJUSTMENT_NOTE_MIN_LENGTH, stockStatusLabel } from "@ai-pos/shared-types";
import { Package } from "lucide-react";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { InventoryEmptyState } from "./InventoryEmptyState";
import { InventoryMetricCard } from "./InventoryMetricCard";
import { InventoryPageHeader, MenuAvailabilityButton } from "./InventoryPageHeader";
import { StockStatusBadge } from "./StockStatusBadge";

vi.mock("../../../components/DataTable", async () => {
  const React = await import("react");
  return {
    DataTable: ({
      "aria-label": label,
      toolbar,
    }: {
      "aria-label"?: string;
      toolbar?: { actions?: React.ReactNode; filters?: Array<{ id: string; label: string }> };
    }) =>
      React.createElement(
        "div",
        { "data-ingredient-stock-table": label },
        toolbar?.filters?.map((filter) =>
          React.createElement("span", { key: filter.id, "data-filter": filter.id }, filter.label),
        ),
        toolbar?.actions,
      ),
    RowActionsMenu: ({ label }: { label: string }) =>
      React.createElement("button", { type: "button", "aria-label": label }, "Actions"),
  };
});

vi.mock("../resource", () => ({
  useResource: () => ({
    data: {
      consolidated: false,
      store_id: "s1",
      rows: [
        {
          product_id: "p1",
          sku: "ING-01",
          name: "Basmati rice",
          brand: null,
          model_number: null,
          is_serialized: false,
          category: "Grains",
          category_id: null,
          sub_category: null,
          sub_category_id: null,
          store_id: "s1",
          store_code: "MAIN",
          store_name: "Main",
          store_count: 1,
          quantity_on_hand: 12,
          quantity_reserved: 2,
          quantity_available: 10,
          min_reorder_level: 5,
          max_stock_level: null,
          aisle_shelf_location: null,
          thumb_url: "https://example.test/rice.jpg",
          status: "ok",
        },
      ],
      units_on_hand: 12,
      low_count: 1,
      out_count: 0,
    },
    error: null,
    loading: false,
    reload: () => undefined,
  }),
  cents: (value: string) => Math.round(Number(value) * 100),
}));

vi.mock("../api", () => ({
  inventoryApi: {
    stock: async () => ({ rows: [] }),
    stores: async () => [],
    products: async () => [],
    adjust: async () => ({}),
    movements: async () => [],
  },
  inventoryError: () => "error",
}));

vi.mock("../../../components/shell/posControls", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../../components/shell/posControls")>();
  return {
    ...actual,
    useDebouncedSearch: (q: string) => ({ debounced: q, flush: () => undefined }),
  };
});

vi.mock("../../../components/ConfirmDialog", () => ({
  useConfirm: () => async () => false,
}));

const access = {
  online: true,
  storeId: "s1",
  manage: true,
  catalogAdmin: true,
  pharmacy: false,
  pharmacyCatalogue: false,
  canAdjust: true,
  canPrice: true,
  weighed: false,
  serialized: false,
  fashion: false,
  fnb: true,
  recipes: true,
  menuModifiers: true,
  profile: "restaurant",
};

describe("ingredient stock badges and chrome", () => {
  it("renders stock status badges with labels and data hooks", () => {
    for (const status of ["ok", "low", "out", "over", "unavailable"] as const) {
      const html = renderToStaticMarkup(<StockStatusBadge status={status} />);
      expect(html).toContain(`data-stock-status="${status}"`);
      expect(html).toContain(stockStatusLabel(status));
    }
  });

  it("renders metric, header, menu availability and empty state hooks", () => {
    const metrics = renderToStaticMarkup(
      <InventoryMetricCard
        icon={Package}
        tone="bg-emerald-50"
        label="On hand"
        value="42 (base units)"
      />,
    );
    expect(metrics).toContain('data-inventory-metric="On hand"');
    expect(metrics).toContain("42 (base units)");

    const header = renderToStaticMarkup(
      <InventoryPageHeader
        title="Ingredient stock"
        description="Track ingredient quantities."
        branchLabel="Main branch"
        menuAvailability={<MenuAvailabilityButton active onClick={() => undefined} />}
      />,
    );
    expect(header).toContain('data-inventory-header="true"');
    expect(header).toContain("Ingredient stock");
    expect(header).toContain("Main branch");
    expect(header).toContain('data-menu-availability="true"');
    expect(header).toContain('aria-pressed="true"');

    const empty = renderToStaticMarkup(<InventoryEmptyState />);
    expect(empty).toContain('data-inventory-empty="true"');
    expect(empty).toContain("No ingredients match");
  });
});

describe("StockPanel assembly", () => {
  it("shows Ingredient stock header, KPIs, toolbar Adjust/Receive and filter fields", async () => {
    const { StockPanel } = await import("./StockPanel");
    const html = renderToStaticMarkup(
      <StockPanel access={access} onOpenPurchaseOrders={() => undefined} />,
    );
    expect(html).toContain('data-ingredient-stock="panel"');
    expect(html).toContain("Ingredient stock");
    expect(html).toContain('data-inventory-metric="On hand"');
    expect(html).toContain('data-inventory-metric="Low stock"');
    expect(html).toContain('data-inventory-metric="Out of stock"');
    expect(html).toContain('data-inventory-metric="Scope"');
    expect(html).toContain('data-ingredient-stock="toolbar-actions"');
    expect(html).toContain('data-adjust-stock="toolbar"');
    expect(html).toContain('data-receive-stock="toolbar"');
    expect(html).toContain("Menu availability");
    expect(html).toContain('data-filter="status"');
    expect(html).toContain('data-filter="category"');
  });

  it("hides Menu availability and uses Stock title when not F&B", async () => {
    const { StockPanel } = await import("./StockPanel");
    const html = renderToStaticMarkup(
      <StockPanel
        access={{ ...access, fnb: false, recipes: false, profile: "grocery" }}
        onOpenPurchaseOrders={() => undefined}
      />,
    );
    expect(html).toContain(">Stock<");
    expect(html).not.toContain("Ingredient stock");
    expect(html).not.toContain("Menu availability");
  });

  it("wires Receive stock to the purchase-orders tab handoff", () => {
    const page = readFileSync(fileURLToPath(new URL("../InventoryPage.tsx", import.meta.url)), "utf8");
    expect(page).toContain('onOpenPurchaseOrders={() => setTab("purchase-orders")}');
    expect(page).toContain("<StockPanel access={access} onOpenPurchaseOrders={onOpenPurchaseOrders} />");
    const panel = readFileSync(fileURLToPath(new URL("./StockPanel.tsx", import.meta.url)), "utf8");
    expect(panel).toContain("data-receive-stock");
    expect(panel).toContain("onOpenPurchaseOrders?.()");
    expect(panel).not.toContain("Stock figures need the live ledger");
  });
});

describe("StockAdjustmentModal", () => {
  it("enforces the shared note minimum and redesigned modal chrome", async () => {
    expect(ADJUSTMENT_NOTE_MIN_LENGTH).toBe(10);
    const { StockAdjustmentModal } = await import("./StockAdjustmentModal");
    const row = {
      product_id: "p1",
      sku: "ING-01",
      name: "Basmati rice",
      brand: null,
      model_number: null,
      is_serialized: false,
      category: "Grains",
      category_id: null,
      sub_category: null,
      sub_category_id: null,
      store_id: "s1",
      store_code: "MAIN",
      store_name: "Main",
      store_count: 1,
      quantity_on_hand: 12,
      quantity_reserved: 2,
      quantity_available: 10,
      min_reorder_level: 5,
      max_stock_level: null,
      aisle_shelf_location: null,
      status: "ok" as const,
    };
    const source = readFileSync(fileURLToPath(new URL("./StockAdjustmentModal.tsx", import.meta.url)), "utf8");
    expect(source).toContain("ADJUSTMENT_NOTE_MIN_LENGTH");
    expect(source).toContain("inventoryApi.adjust");
    expect(source).toContain("StockImpactPreview");
    const html = renderToStaticMarkup(
      <StockAdjustmentModal
        row={row}
        pharmacy={false}
        online
        storeId="s1"
        onClose={() => undefined}
        onSaved={() => undefined}
        onError={() => undefined}
      />,
    );
    expect(html).toContain('data-stock-adjustment="modal"');
    expect(html).toContain("Adjust Stock");
    expect(html).toContain("Basmati rice");
    expect(html).toContain("Stock impact");
    expect(html).toContain("Save adjustment");
    expect(html).toContain("Add to stock");
    expect(html).toContain("Remove from stock");
  });
});
