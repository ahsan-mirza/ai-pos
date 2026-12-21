import { formatMoney, fromPriceCents, type BusinessProfile, type ProductUpsert } from "@ai-pos/shared-types";
import type { LucideIcon } from "lucide-react";
import {
  Barcode,
  Box,
  ChefHat,
  CirclePercent,
  Coins,
  Cpu,
  Layers,
  Package,
  Palette,
  Ruler,
  ScanLine,
  Shirt,
  Tag,
  Tags,
} from "lucide-react";
import { stockUnit } from "../catalogCard";
import {
  ITEM_LABEL,
  MISSING,
  TAX_LABEL,
  isElectronicsProfile,
  isFashionProfile,
  isGroceryProfile,
  isLaundryProfile,
  isMenuProfile,
  isWholesaleProfile,
} from "./productInfoLabels";

export type ProductInfoFieldId =
  | "selling_price"
  | "barcode"
  | "unit"
  | "tax"
  | "price_includes_tax"
  | "type"
  | "brand"
  | "model"
  | "plu"
  | "tracking"
  | "cost"
  | "sku"
  | "season"
  | "collection"
  | "material"
  | "fit"
  | "gender"
  | "moq"
  | "sellable_units";

export type ProductInfoField = {
  id: ProductInfoFieldId;
  label: string;
  value: string;
  icon: LucideIcon;
  kind?: "text" | "barcode";
};

function displayOr(value: string | null | undefined, fallback: string): string {
  const trimmed = value?.trim() ?? "";
  return trimmed !== "" ? trimmed : fallback;
}

export function sellingPriceLabel(
  product: ProductUpsert,
  variants: ProductUpsert[],
  currency: string,
  perVariant: boolean,
): string {
  if (perVariant && variants.length > 0) {
    const amounts = variants.map((item) => item.price_cents);
    const low = Math.min(...amounts);
    const high = Math.max(...amounts);
    return low === high ? formatMoney(low, currency) : `${formatMoney(low, currency)} – ${formatMoney(high, currency)}`;
  }
  const from = fromPriceCents(product.price_options);
  if (from != null) return formatMoney(from, currency);
  if (product.sold_by_weight) return `${formatMoney(product.price_cents, currency)} /kg`;
  return formatMoney(product.price_cents, currency);
}

function unitLabel(product: ProductUpsert): string {
  if (product.sold_by_weight) return "Kilogram";
  return displayOr(stockUnit(product), MISSING.configured);
}

function typeLabel(product: ProductUpsert, profile: BusinessProfile): string {
  if (product.item_type) return ITEM_LABEL[product.item_type] ?? product.item_type;
  if (product.is_service || isLaundryProfile(profile)) return "Service";
  return MISSING.configured;
}

/**
 * Profile-aware read-only fields for the product information grid.
 * Only includes fields that are relevant to the active business profile.
 */
export function buildProductInfoFields(input: {
  product: ProductUpsert;
  variants: ProductUpsert[];
  currency: string;
  profile: BusinessProfile;
  perVariant?: boolean;
  costCents?: number | null;
}): ProductInfoField[] {
  const { product, variants, currency, profile, perVariant = false, costCents = null } = input;
  const fields: ProductInfoField[] = [];

  fields.push({
    id: "selling_price",
    label: "Selling Price",
    value: sellingPriceLabel(product, variants, currency, perVariant),
    icon: Tag,
  });

  if (!perVariant) {
    fields.push({
      id: "barcode",
      label: "Barcode",
      value: displayOr(product.barcode, MISSING.available),
      icon: Barcode,
      kind: "barcode",
    });
  }

  if (!perVariant && !isMenuProfile(profile)) {
    if (costCents != null) {
      fields.push({
        id: "cost",
        label: "Cost",
        value: formatMoney(costCents, currency),
        icon: Coins,
      });
    }
  }

  if (!perVariant && (isElectronicsProfile(profile) || isWholesaleProfile(profile) || isFashionProfile(profile))) {
    if (product.brand?.trim()) {
      fields.push({ id: "brand", label: "Brand", value: product.brand.trim(), icon: Tags });
    }
  }

  if (!perVariant && isElectronicsProfile(profile) && product.model_number?.trim()) {
    fields.push({ id: "model", label: "Model", value: product.model_number.trim(), icon: Cpu });
  }

  if (!perVariant && !product.sold_by_weight) {
    const unit = stockUnit(product);
    if (unit || isMenuProfile(profile) || isGroceryProfile(profile) || isWholesaleProfile(profile)) {
      fields.push({
        id: "unit",
        label: "Unit",
        value: unitLabel(product),
        icon: Box,
      });
    }
  } else if (!perVariant && product.sold_by_weight && (isGroceryProfile(profile) || isMenuProfile(profile))) {
    fields.push({ id: "unit", label: "Unit", value: "Kilogram", icon: Box });
  }

  if (!perVariant) {
    fields.push({
      id: "tax",
      label: "Tax",
      value: product.tax_category ? (TAX_LABEL[product.tax_category] ?? product.tax_category) : MISSING.configured,
      icon: Coins,
    });
    fields.push({
      id: "price_includes_tax",
      label: "Price Includes Tax",
      value: product.price_includes_tax ? "Yes" : "No",
      icon: CirclePercent,
    });
  }

  if (!perVariant && (isMenuProfile(profile) || isLaundryProfile(profile))) {
    fields.push({
      id: "type",
      label: "Type",
      value: typeLabel(product, profile),
      icon: ChefHat,
    });
  }

  if (!perVariant && isGroceryProfile(profile) && product.plu_code?.trim()) {
    fields.push({ id: "plu", label: "PLU", value: product.plu_code.trim(), icon: Tags });
  }

  if (!perVariant && isElectronicsProfile(profile) && product.is_serialized) {
    fields.push({ id: "tracking", label: "Tracking", value: "IMEI / serial", icon: ScanLine });
  }

  if (!perVariant && isFashionProfile(profile)) {
    if (product.season?.trim()) fields.push({ id: "season", label: "Season", value: product.season.trim(), icon: Shirt });
    if (product.collection?.trim()) fields.push({ id: "collection", label: "Collection", value: product.collection.trim(), icon: Palette });
    if (product.material?.trim()) fields.push({ id: "material", label: "Material", value: product.material.trim(), icon: Layers });
    if (product.fit?.trim()) fields.push({ id: "fit", label: "Fit", value: product.fit.trim(), icon: Ruler });
    if (product.gender) fields.push({ id: "gender", label: "Gender", value: product.gender, icon: Shirt });
  }

  if (!perVariant && isWholesaleProfile(profile)) {
    if (product.min_order_quantity != null && product.min_order_quantity > 1) {
      fields.push({
        id: "moq",
        label: "Min. order",
        value: String(product.min_order_quantity),
        icon: Package,
      });
    }
    const packs = product.unit_options?.map((row) => row.name).filter(Boolean) ?? [];
    if (packs.length > 0) {
      fields.push({
        id: "sellable_units",
        label: "Pack sizes",
        value: packs.join(", "),
        icon: Box,
      });
    }
  }

  if (!perVariant && !isMenuProfile(profile) && product.sku?.trim() && !isFashionProfile(profile)) {
    // SKU is already shown under the title for non-variant retail; keep grid free of duplicates.
  }

  return fields;
}

export function productIsTracked(product: ProductUpsert): boolean {
  return product.is_stock_tracked !== false && !product.is_service && !product.has_recipe && product.item_type !== "MADE_TO_ORDER";
}
