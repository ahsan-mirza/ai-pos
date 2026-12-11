import type { MenuPriceOption, ProductUpsert } from "@ai-pos/shared-types";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { QuantityModal } from "./QuantityModal";
import { ModalActionBar, PortionOptionCard, PortionSelector, PriceSummary, ProductModalHeader, QuantityStepper } from "./productSelection";
import { claimSubmit, parseSellQuantity, releaseSubmit, sellLineTotalCents } from "./sellQuantity";

const water = {
  id: "water",
  name: "Mineral Water",
  sku: "WATER",
  barcode: "100",
  category: "Drinks",
  price_cents: 200,
  currency: "AED",
  is_serialized: false,
  stock_quantity: 0,
  store_id: "store",
} as ProductUpsert;

const portions: MenuPriceOption[] = [
  { id: "small", product_id: "daal", name: "Small Plate", price_cents: 300, sku: null, is_active: true, position: 0 },
  { id: "medium", product_id: "daal", name: "Medium Plate", price_cents: 500, sku: null, is_active: true, position: 1 },
  { id: "full", product_id: "daal", name: "Full Plate", price_cents: 900, sku: null, is_active: true, position: 2 },
];

const daal = { ...water, id: "daal", name: "Daal Channa", sku: "DAAL", category: "Daal", price_cents: 300 } as ProductUpsert;

describe("sell quantity", () => {
  it("rejects empty, zero, negative, and text", () => {
    expect(parseSellQuantity("")).toBeNull();
    expect(parseSellQuantity("0")).toBeNull();
    expect(parseSellQuantity("-1")).toBeNull();
    expect(parseSellQuantity("1.5")).toBeNull();
    expect(parseSellQuantity("no")).toBeNull();
    expect(parseSellQuantity("2")).toBe(2);
  });

  it("ignores a second submit while the first confirmation is still claimed", () => {
    const guard = { current: false };
    expect(claimSubmit(guard)).toBe(true);
    expect(claimSubmit(guard)).toBe(false);
    releaseSubmit(guard);
    expect(claimSubmit(guard)).toBe(true);
  });

  it("multiplies the selected portion in minor units", () => {
    expect(sellLineTotalCents(300, "2")).toBe(600);
    expect(sellLineTotalCents(500, "2")).toBe(1000);
    expect(sellLineTotalCents(900, "3")).toBe(2700);
    expect(sellLineTotalCents(200, "0")).toBeNull();
  });
});

describe("product selection building blocks", () => {
  it("renders the product header with category and close control", () => {
    const html = renderToStaticMarkup(
      <ProductModalHeader
        titleId="title"
        name="Daal Channa"
        category="Daal"
        description="Choose a portion and quantity to add to the sale."
        onClose={() => undefined}
      />,
    );
    expect(html).toContain("Daal Channa");
    expect(html).toContain("Daal");
    expect(html).toContain("Choose a portion and quantity to add to the sale.");
    expect(html).toContain('aria-label="Close"');
  });

  it("marks a portion card selected with Axiz orange styling hooks", () => {
    const selected = renderToStaticMarkup(
      <PortionOptionCard option={portions[2]!} selected currency="AED" onSelect={() => undefined} />,
    );
    const idle = renderToStaticMarkup(
      <PortionOptionCard option={portions[0]!} selected={false} currency="AED" onSelect={() => undefined} />,
    );
    expect(selected).toContain('aria-checked="true"');
    expect(selected).toContain("border-primary");
    expect(selected).toContain("Full Plate");
    expect(selected).toContain("9.00");
    expect(idle).toContain('aria-checked="false"');
    expect(idle).toContain("Small Plate");
  });

  it("shows a required badge and reflowing portion grid", () => {
    const html = renderToStaticMarkup(
      <PortionSelector options={portions} selectedId={null} currency="AED" onSelect={() => undefined} />,
    );
    expect(html).toContain("Portion Size");
    expect(html).toContain("Required");
    expect(html).toContain("min-[22rem]:grid-cols-2");
    expect(html).toContain("Small Plate");
    expect(html).toContain("Medium Plate");
    expect(html).toContain("Full Plate");
  });

  it("disables the minus control at the minimum quantity", () => {
    const html = renderToStaticMarkup(<QuantityStepper id="qty" value="1" onChange={() => undefined} />);
    expect(html).toContain("Decrease quantity");
    expect(html).toContain("Increase quantity");
    expect(html).toMatch(/disabled[^>]*aria-label="Decrease quantity"|aria-label="Decrease quantity"[^>]*disabled/);
    expect(html).toContain('value="1"');
  });

  it("summarizes unit price, quantity, and total", () => {
    const html = renderToStaticMarkup(
      <PriceSummary id="summary" unitCents={600} quantity={2} totalCents={1200} currency="AED" />,
    );
    expect(html).toContain("Unit price");
    expect(html).toContain("Quantity");
    expect(html).toContain("Total");
    expect(html).toContain("6.00");
    expect(html).toContain("12.00");
  });

  it("keeps Add to Sale disabled until the caller enables it", () => {
    const html = renderToStaticMarkup(
      <ModalActionBar confirmLabel="Add to Sale" confirmDisabled onCancel={() => undefined} />,
    );
    expect(html).toContain("Cancel");
    expect(html).toMatch(/disabled[^>]*>[\s\S]*Add to Sale/);
  });
});

describe("quantity and portion modal", () => {
  it("hides portions for a single price and offers the stepper", () => {
    const html = renderToStaticMarkup(
      <QuantityModal product={water} currency="AED" onClose={() => undefined} onConfirm={() => true} />,
    );
    expect(html).toContain("Choose a quantity to add to the sale.");
    expect(html).not.toContain("Portion Size");
    expect(html).toContain("Decrease quantity");
    expect(html).toContain("Increase quantity");
    expect(html).toContain("Add 1 —");
    expect(html).toContain("Drinks");
  });

  it("shows portions with none selected and keeps add disabled", () => {
    const html = renderToStaticMarkup(
      <QuantityModal product={daal} options={portions} currency="AED" onClose={() => undefined} onConfirm={() => true} />,
    );
    expect(html).toContain("Choose a portion and quantity to add to the sale.");
    expect(html).toContain("Small Plate");
    expect(html).toContain("Medium Plate");
    expect(html).toContain("Full Plate");
    expect(html).toContain("No portion selected");
    expect(html).toContain("Required");
    expect(html).toContain("choice-control");
    expect(html).toContain('aria-checked="false"');
    expect(html).toMatch(/disabled[^>]*>[\s\S]*Add to Sale/);
    expect(html).toContain("Unit price");
    expect(html).toContain("—");
  });

  it("preselects a portion only when an existing line is edited", () => {
    const html = renderToStaticMarkup(
      <QuantityModal
        product={daal}
        options={portions}
        currency="AED"
        initialQuantity={2}
        initialOptionId="medium"
        editing
        onClose={() => undefined}
        onConfirm={() => true}
      />,
    );
    expect(html).toContain('aria-checked="true"');
    expect(html).toContain("Update 2 × Medium Plate");
    expect(html).toContain('value="2"');
    expect(html).not.toContain("No portion selected");
  });

  it("uses a bottom-sheet layout on narrow screens and a centered card on desktop", () => {
    const html = renderToStaticMarkup(
      <QuantityModal product={daal} options={portions} currency="AED" onClose={() => undefined} onConfirm={() => true} />,
    );
    expect(html).toContain("items-end");
    expect(html).toContain("sm:items-center");
    expect(html).toContain("max-h-[100dvh]");
    expect(html).toContain("sm:max-h-[92dvh]");
    expect(html).toContain("min-w-0");
    expect(html).toContain("overflow-x-hidden");
  });

  it("ignores inactive portions and keeps single-price products on the shelf price", () => {
    const mixed: MenuPriceOption[] = [
      ...portions,
      { id: "retired", product_id: "daal", name: "Retired Plate", price_cents: 100, sku: null, is_active: false, position: 9 },
    ];
    const withPortions = renderToStaticMarkup(
      <QuantityModal product={daal} options={mixed} currency="AED" onClose={() => undefined} onConfirm={() => true} />,
    );
    const single = renderToStaticMarkup(
      <QuantityModal product={water} options={[{ id: "only", product_id: "water", name: "Bottle", price_cents: 250, sku: null, is_active: true, position: 0 }]} currency="AED" onClose={() => undefined} onConfirm={() => true} />,
    );
    expect(withPortions).not.toContain("Retired Plate");
    expect(single).not.toContain("Portion Size");
    expect(single).toContain("2.00");
  });
});
