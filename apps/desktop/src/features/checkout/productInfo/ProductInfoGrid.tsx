import type { ReactNode } from "react";
import { ProductBarcodeField } from "./ProductBarcodeField";
import { ProductInfoField } from "./ProductInfoField";
import type { ProductInfoField as Field } from "./productInfoFields";
import { MISSING } from "./productInfoLabels";

export function ProductInfoGrid({ fields }: { fields: Field[] }) {
  if (fields.length === 0) return null;

  const cells: ReactNode[] = fields.map((field) => {
    if (field.kind === "barcode") {
      return <ProductBarcodeField key={field.id} barcode={field.value === MISSING.available ? "" : field.value} />;
    }
    return <ProductInfoField key={field.id} icon={field.icon} label={field.label} value={field.value} />;
  });

  return (
    <div
      className="grid grid-cols-1 gap-2.5 sm:grid-cols-2"
      data-product-info-grid="responsive"
      role="list"
      aria-label="Product information"
    >
      {cells.map((cell, index) => (
        <div key={index} role="listitem" className="min-w-0">
          {cell}
        </div>
      ))}
    </div>
  );
}
