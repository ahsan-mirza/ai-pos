import type { TableFilter } from "../../../components/DataTable";
import type { PricingFilters } from "./pricingMetrics";

/** Builds shared FilterDrawer descriptors. Search stays in the DataTable toolbar. */
export function pricingTableFilters(
  filters: PricingFilters,
  categories: readonly string[],
  brands: readonly string[],
  options: { showPortions: boolean; showBrand: boolean },
  onChange: (next: PricingFilters) => void,
): TableFilter[] {
  const result: TableFilter[] = [
    {
      id: "category",
      label: "Category",
      value: filters.category,
      clearedValue: "",
      onChange: (value) => onChange({ ...filters, category: value }),
      options: [{ value: "", label: "All categories" }, ...categories.map((name) => ({ value: name, label: name }))],
    },
    {
      id: "activity",
      label: "Status",
      value: filters.activity,
      clearedValue: "all",
      onChange: (value) => onChange({ ...filters, activity: value as PricingFilters["activity"] }),
      options: [
        { value: "all", label: "All statuses" },
        { value: "active", label: "Active" },
        { value: "inactive", label: "Inactive" },
      ],
    },
  ];
  if (options.showBrand && brands.length > 0) {
    result.push({
      id: "brand",
      label: "Brand",
      value: filters.brand,
      clearedValue: "",
      onChange: (value) => onChange({ ...filters, brand: value }),
      options: [{ value: "", label: "All brands" }, ...brands.map((name) => ({ value: name, label: name }))],
    });
  }
  if (options.showPortions) {
    result.push({
      id: "portion",
      label: "Price",
      value: filters.portion,
      clearedValue: "all",
      onChange: (value) => onChange({ ...filters, portion: value as PricingFilters["portion"] }),
      options: [
        { value: "all", label: "All prices" },
        { value: "single", label: "Single price" },
        { value: "portions", label: "Multiple portions" },
      ],
    });
  }
  return result;
}

export function PricingFilterDrawer() {
  return null;
}
