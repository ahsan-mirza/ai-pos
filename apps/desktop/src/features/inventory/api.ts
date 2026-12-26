import type {
  PharmacyProductDetail,
  PriceChange as SharedPriceChange,
  Product,
  ReplenishmentAcceptResult,
  ReplenishmentRun,
  SeasonalEvent,
  StockRow as SharedStockRow,
  StockSummary,
  StockTransfer,
  SupplierLeadTime,
  Weekday,
} from "@ai-pos/shared-types";
import { RetailRequestError, retailCall, retailPage, retailUpload } from "../../lib/retailClient";
import { retailProblem } from "../../lib/retailProblem";
import { flushSync, inTauri } from "../../lib/tauri";
import { downloadWorkbook } from "./workbookClient";

/** Desktop stock rows match the shared ledger shape (includes thumb_url and menu fields). */
export type StockRow = SharedStockRow;

/** Scheduled price-change batches match Business Pro / shared-types. */
export type PriceChangeRow = SharedPriceChange;

export type ProductDetail = Product;

/** Till product writes never carry the Business Pro ingredient requirement. */
export function tillProductBody(body: Record<string, unknown>): Record<string, unknown> {
  if (!("sell_without_recipe" in body)) return body;
  const rest = { ...body };
  delete rest.sell_without_recipe;
  return rest;
}

export function inventoryError(error: unknown, fallback: string): string {
  if (error instanceof RetailRequestError) return retailProblem(error, fallback);
  return error instanceof Error ? retailProblem(error, fallback) : fallback;
}

export function isOffline(error: unknown): boolean {
  return error instanceof RetailRequestError && error.offline;
}

function query(params: Record<string, string | number | null | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== null && value !== undefined && value !== "") search.set(key, String(value));
  }
  const text = search.toString();
  return text === "" ? "" : `?${text}`;
}

/** List GETs are arrays. Offline fallbacks used to wrap them as `{ rows }`. */
export function listRows<T>(value: T[] | { rows?: T[] } | null | undefined): T[] {
  if (Array.isArray(value)) return value;
  if (value && Array.isArray(value.rows)) return value.rows;
  return [];
}

export const inventoryApi = {
  stock: async (params: Record<string, string | null | undefined>) => {
    if (!inTauri()) return retailCall<StockSummary>("GET", `/api/v1/inventory/stock${query(params)}`);
    const core = await import("@tauri-apps/api/core");
    return core.invoke<StockSummary>("local_stock_summary", {
      storeId: params.store_id ?? "",
      query: params.q ?? "",
      status: params.status ?? "",
      view: params.view ?? "stock",
    });
  },
  refreshStock: async (params: Record<string, string | null | undefined>) => {
    if (!inTauri()) return false;
    try {
      const live = await retailCall<StockSummary>("GET", `/api/v1/inventory/stock${query(params)}`);
      const core = await import("@tauri-apps/api/core");
      await core.invoke("remember_stock_summary", { summary: live });
      return true;
    } catch {
      return false;
    }
  },
  movements: async (params: Record<string, string | number | null | undefined>) => {
    try {
      const value = await retailCall<MovementRow[] | { rows?: MovementRow[] }>(
        "GET",
        `/api/v1/inventory/movements${query(params)}`,
      );
      if (Array.isArray(value)) return value;
      if (value && Array.isArray(value.rows)) return value.rows;
      return [];
    } catch (error) {
      if (inTauri()) return [];
      throw error;
    }
  },
  adjust: async (body: import("@ai-pos/shared-types").ManualAdjustment) => {
    if (!inTauri()) return retailCall<import("@ai-pos/shared-types").ManualAdjustmentResult>("POST", "/api/v1/inventory/adjust", body);
    const core = await import("@tauri-apps/api/core");
    const saved = await core.invoke<import("@ai-pos/shared-types").ManualAdjustmentResult>("local_stock_adjust", { body });
    void flushSync().catch(() => undefined);
    return saved;
  },
  products: async (params: Record<string, string | number | null | undefined>) =>
    listRows(await retailCall<ProductRow[] | { rows?: ProductRow[] }>("GET", `/api/v1/products${query(params)}`)),
  searchProducts: async (q: string, storeId: string | null) =>
    listRows(
      await retailCall<{ product: ProductRow }[] | { rows?: { product: ProductRow }[] }>(
        "GET",
        `/api/v1/products/search${query({ q, limit: 50, store_id: storeId })}`,
      ),
    ),
  product: (id: string) => retailCall<ProductDetail>("GET", `/api/v1/products/${id}`),
  createProduct: (body: Record<string, unknown>) =>
    retailCall<ProductRow>("POST", "/api/v1/inventory/products", tillProductBody(body)),
  createPharmacyProduct: (body: Record<string, unknown>) =>
    retailCall<ProductRow>("POST", "/api/v1/pharmacy/products", tillProductBody(body)),
  updateProduct: (id: string, body: Record<string, unknown>) =>
    retailCall<ProductRow>("PATCH", `/api/v1/products/${id}`, tillProductBody(body)),
  updatePharmacyProduct: (id: string, body: Record<string, unknown>) =>
    retailCall<ProductRow>("PATCH", `/api/v1/pharmacy/products/${id}`, tillProductBody(body)),
  deleteProduct: (id: string) => retailCall<unknown>("DELETE", `/api/v1/products/${id}`),
  uploadProductImage: (productId: string, file: File) =>
    retailUpload(`/api/v1/inventory/products/${productId}/images`, file),
  productImages: (productId: string) =>
    retailCall<CatalogueImage[]>("GET", `/api/v1/inventory/products/${productId}/images`),
  updateImage: (imageId: string, body: Record<string, unknown>) =>
    retailCall<CatalogueImage>("PATCH", `/api/v1/inventory/images/${imageId}`, body),
  deleteImage: (imageId: string) => retailCall<unknown>("DELETE", `/api/v1/inventory/images/${imageId}`),
  uploadModelImage: (modelId: string, file: File) => retailUpload(`/api/v1/product-models/${modelId}/images`, file),
  categories: () => retailCall<CategoryRow[]>("GET", "/api/v1/categories"),
  createCategory: (body: Record<string, unknown>) => retailCall<CategoryRow>("POST", "/api/v1/categories", body),
  createSubCategory: (categoryId: string, body: Record<string, unknown>) =>
    retailCall<SubCategoryRow>("POST", `/api/v1/categories/${categoryId}/sub-categories`, body),
  updateCategory: (id: string, body: Record<string, unknown>) => retailCall<CategoryRow>("PATCH", `/api/v1/categories/${id}`, body),
  updateSubCategory: (id: string, body: Record<string, unknown>) =>
    retailCall<SubCategoryRow>("PATCH", `/api/v1/categories/sub-categories/${id}`, body),
  deleteSubCategory: (id: string) => retailCall<unknown>("DELETE", `/api/v1/categories/sub-categories/${id}`),
  deleteCategory: (id: string) => retailCall<unknown>("DELETE", `/api/v1/categories/${id}`),
  assignedCategoryModels: (id: string) =>
    retailCall<{ model_count: number; models: CategoryAssignedModel[] }>("GET", `/api/v1/categories/${id}/assigned-models`),
  moveAndDeleteCategory: (id: string, body: Record<string, unknown>) =>
    retailCall<unknown>("POST", `/api/v1/categories/${id}/move-and-delete`, body),
  brands: () => retailCall<BrandRow[]>("GET", "/api/v1/brands"),
  createBrand: (body: Record<string, unknown>) => retailCall<NamedRow>("POST", "/api/v1/brands", body),
  updateBrand: (id: string, body: Record<string, unknown>) => retailCall<NamedRow>("PATCH", `/api/v1/brands/${id}`, body),
  deleteBrand: (id: string) => retailCall<unknown>("DELETE", `/api/v1/brands/${id}`),
  models: async (params: Record<string, string | null | undefined> = {}) =>
    listRows(await retailCall<ModelRow[] | { rows?: ModelRow[] }>("GET", `/api/v1/product-models${query(params)}`)),
  createModel: (body: Record<string, unknown>) => retailCall<ModelRow>("POST", "/api/v1/product-models", body),
  modelMatrix: (id: string) => retailCall<VariantMatrix>("GET", `/api/v1/product-models/${id}/matrix`),
  generateMatrix: (id: string, body: Record<string, unknown>) =>
    retailCall<unknown>("POST", `/api/v1/product-models/${id}/matrix`, body),
  updateModel: (id: string, body: Record<string, unknown>) => retailCall<ModelRow>("PATCH", `/api/v1/product-models/${id}`, body),
  units: () => retailCall<UnitRow[]>("GET", "/api/v1/units"),
  createUnit: (body: Record<string, unknown>) => retailCall<UnitRow>("POST", "/api/v1/units", body),
  updateUnit: (id: string, body: Record<string, unknown>) => retailCall<UnitRow>("PATCH", `/api/v1/units/${id}`, body),
  deleteUnit: (id: string) => retailCall<unknown>("DELETE", `/api/v1/units/${id}`),
  pricing: (params: { q?: string; category_id?: string | null; brand?: string | null; limit?: number } | string) => {
    const normalized =
      typeof params === "string"
        ? { q: params, limit: 1000 }
        : { q: params.q, category_id: params.category_id, brand: params.brand, limit: params.limit ?? 1000 };
    return retailCall<import("@ai-pos/shared-types").PricingMatrix>(
      "GET",
      `/api/v1/pricing/matrix${query(normalized)}`,
    );
  },
  updatePrice: (productId: string, body: Record<string, unknown>) =>
    retailCall<import("@ai-pos/shared-types").PricingRow>("PUT", `/api/v1/pricing/products/${productId}`, body),
  bulkUpdatePrices: (body: import("@ai-pos/shared-types").BulkPriceUpdate) =>
    retailCall<import("@ai-pos/shared-types").BulkPriceResult>("PUT", "/api/v1/pricing/bulk", body),
  priceLists: () => retailCall<PriceListRow[]>("GET", "/api/v1/price-lists"),
  priceList: (id: string) => retailCall<PriceListDetail>("GET", `/api/v1/price-lists/${id}`),
  createPriceList: (body: Record<string, unknown>) => retailCall<PriceListRow>("POST", "/api/v1/price-lists", body),
  updatePriceList: (id: string, body: Record<string, unknown>) => retailCall<PriceListRow>("PUT", `/api/v1/price-lists/${id}`, body),
  deletePriceList: (id: string) => retailCall<unknown>("DELETE", `/api/v1/price-lists/${id}`),
  putPriceListItems: (id: string, items: Record<string, unknown>[]) =>
    retailCall<PriceListDetail>("PUT", `/api/v1/price-lists/${id}/items`, { items }),
  importPriceListCsv: (id: string, csv: string, replace: boolean) =>
    retailCall<{ imported: number; skipped: string[] }>("POST", `/api/v1/price-lists/${id}/import`, { csv, replace }),
  exportPriceListCsv: (id: string, name: string) =>
    downloadWorkbook(
      `/api/v1/price-lists/${id}/export.csv`,
      `${name.replace(/[^a-z0-9]+/gi, "-").toLowerCase() || "price-list"}.csv`,
    ),
  priceListGroups: () => retailCall<PriceListGroupRow[]>("GET", "/api/v1/price-lists/groups"),
  createPriceListGroup: (body: Record<string, unknown>) =>
    retailCall<PriceListGroupRow>("POST", "/api/v1/price-lists/groups", body),
  updatePriceListGroup: (id: string, body: Record<string, unknown>) =>
    retailCall<PriceListGroupRow>("PUT", `/api/v1/price-lists/groups/${id}`, body),
  priceListCustomers: async () => {
    const result = await retailCall<PriceListCustomerRow[] | { rows: PriceListCustomerRow[] }>(
      "GET",
      "/api/v1/customers?include_inactive=false&limit=200&offset=0",
    );
    return Array.isArray(result) ? result : (result.rows ?? []);
  },
  priceChanges: () => retailCall<PriceChangeRow[]>("GET", "/api/v1/price-lists/changes"),
  priceChange: (id: string) => retailCall<PriceChangeRow>("GET", `/api/v1/price-lists/changes/${id}`),
  createPriceChange: (body: Record<string, unknown>) => retailCall<PriceChangeRow>("POST", "/api/v1/price-lists/changes", body),
  cancelPriceChange: (id: string) => retailCall<PriceChangeRow>("POST", `/api/v1/price-lists/changes/${id}/cancel`, {}),
  applyPriceChange: (id: string) => retailCall<PriceChangeRow>("POST", `/api/v1/price-lists/changes/${id}/apply`, {}),
  batches: (params: Record<string, string | number | null | undefined>) =>
    retailCall<{ rows: BatchRow[] }>("GET", `/api/v1/inventory/batches${query({ ...params, limit: 50 })}`),
  batch: (id: string) => retailCall<BatchDetail>("GET", `/api/v1/inventory/batches/${id}`),
  expiring: () => retailCall<ExpiringRow[]>("GET", "/api/v1/inventory/expiring"),
  writeOff: (body: Record<string, unknown>) => retailCall<unknown>("POST", "/api/v1/inventory/expiry-writeoff", body),
  replenishment: (storeId: string) =>
    retailCall<ReplenishmentRun | null>("GET", `/api/v1/replenishment/runs/latest?store_id=${encodeURIComponent(storeId)}`),
  runReplenishment: (storeId: string, reviewDays = 7) =>
    retailCall<ReplenishmentRun>("POST", "/api/v1/replenishment/runs", { store_id: storeId, review_days: reviewDays }),
  acceptReplenishment: (runId: string, lines: { id: string; quantity: number }[]) =>
    retailCall<ReplenishmentAcceptResult>("POST", `/api/v1/replenishment/runs/${runId}/accept`, { lines }),
  dismissReplenishmentSuggestion: (suggestionId: string) =>
    retailCall<ReplenishmentRun>("POST", `/api/v1/replenishment/suggestions/${suggestionId}/dismiss`, {}),
  replenishmentEvents: () => retailCall<SeasonalEvent[]>("GET", "/api/v1/replenishment/events"),
  createReplenishmentEvent: (body: {
    name: string;
    starts_on: string;
    ends_on: string;
    uplift_bps: number;
    category_id?: string | null;
  }) => retailCall<SeasonalEvent[]>("POST", "/api/v1/replenishment/events", body),
  deleteReplenishmentEvent: (eventId: string) =>
    retailCall<SeasonalEvent[]>("DELETE", `/api/v1/replenishment/events/${eventId}`),
  replenishmentSuppliers: () => retailCall<SupplierLeadTime[]>("GET", "/api/v1/replenishment/suppliers"),
  updateReplenishmentSupplierTerms: (
    supplierId: string,
    body: { lead_time_days: number; moq: number; pack_size: number; order_days: Weekday[] },
  ) => retailCall<SupplierLeadTime[]>("PUT", `/api/v1/replenishment/suppliers/${supplierId}/terms`, body),
  counts: async (storeId: string | null) =>
    listRows(
      await retailCall<CountSummary[] | { rows?: CountSummary[] }>(
        "GET",
        `/api/v1/inventory/counts${query({ store_id: storeId, limit: 50 })}`,
      ),
    ),
  createCount: (body: Record<string, unknown>) => retailCall<CountDetail>("POST", "/api/v1/inventory/counts", body),
  count: (id: string) => retailCall<CountDetail>("GET", `/api/v1/inventory/counts/${id}`),
  recordCount: (id: string, entries: { product_id: string; counted_qty: number }[]) =>
    retailCall<CountDetail>("PUT", `/api/v1/inventory/counts/${id}/lines`, { entries }),
  submitCount: (id: string) => retailCall<CountDetail>("POST", `/api/v1/inventory/counts/${id}/submit`, {}),
  reviewCount: (id: string, action: "post" | "cancel") => retailCall<CountDetail>("POST", `/api/v1/inventory/counts/${id}/${action}`, {}),
  purchaseOrders: (storeId: string | null) =>
    retailPage<PurchaseOrder>(`/api/v1/inventory/purchase-orders${query({ store_id: storeId, offset: 0, limit: 50 })}`),
  purchaseOrder: (id: string) => retailCall<PurchaseOrder>("GET", `/api/v1/inventory/purchase-orders/${id}`),
  createPurchaseOrder: (body: import("@ai-pos/shared-types").PurchaseOrderCreate) =>
    retailCall<PurchaseOrder>("POST", "/api/v1/inventory/purchase-orders", body),
  updatePurchaseOrder: (id: string, body: import("@ai-pos/shared-types").PurchaseOrderCreate) =>
    retailCall<PurchaseOrder>("PUT", `/api/v1/inventory/purchase-orders/${id}`, body),
  placePurchaseOrder: (id: string) => retailCall<PurchaseOrder>("POST", `/api/v1/inventory/purchase-orders/${id}/order`, {}),
  receivePurchaseOrder: (id: string, body: import("@ai-pos/shared-types").ReceiveRequest) =>
    retailCall<PurchaseOrder>("POST", `/api/v1/inventory/purchase-orders/${id}/receive`, body),
  cancelPurchaseOrder: (id: string) => retailCall<PurchaseOrder>("POST", `/api/v1/inventory/purchase-orders/${id}/cancel`, {}),
  transfers: (storeId: string | null) =>
    retailPage<StockTransfer>(`/api/v1/inventory/transfers${query({ store_id: storeId, offset: 0, limit: 50 })}`),
  createTransfer: (body: import("@ai-pos/shared-types").TransferCreate) =>
    retailCall<StockTransfer>("POST", "/api/v1/inventory/transfers", body),
  transfer: (id: string) => retailCall<StockTransfer>("GET", `/api/v1/inventory/transfers/${id}`),
  shipTransfer: (id: string, body: import("@ai-pos/shared-types").TransferShip = { serial_lines: [] }) =>
    retailCall<StockTransfer>("POST", `/api/v1/inventory/transfers/${id}/ship`, body),
  receiveTransfer: (id: string) => retailCall<StockTransfer>("POST", `/api/v1/inventory/transfers/${id}/receive`, {}),
  cancelTransfer: (id: string) => retailCall<StockTransfer>("POST", `/api/v1/inventory/transfers/${id}/cancel`, {}),
  stores: async () => {
    const value = await retailCall<StoreRow[] | { rows?: StoreRow[] }>("GET", "/api/v1/stores?limit=200");
    if (Array.isArray(value)) return value;
    if (value && Array.isArray(value.rows)) return value.rows;
    return [];
  },
  serials: (q: string) => retailCall<SerialSearch>("GET", `/api/v1/serials/search${query({ query: q, status: "any", limit: 25 })}`),
  recipes: () => retailCall<RecipeDetail[]>("GET", "/api/v1/recipes"),
  previewRecipe: (productId: string, body: import("@ai-pos/shared-types").RecipeInput) =>
    retailCall<RecipeDetail>("POST", `/api/v1/recipes/${productId}/preview`, body),
  saveRecipe: (productId: string, body: import("@ai-pos/shared-types").RecipeInput) => {
    void productId;
    void body;
    return Promise.reject(new Error("Recipes are set in Business Pro. This register cannot change them."));
  },
  deleteRecipe: (productId: string) => {
    void productId;
    return Promise.reject(new Error("Recipes are set in Business Pro. This register cannot change them."));
  },
  priceOptions: (productId: string) =>
    retailCall<{ id: string; name: string; price_cents: number; is_active: boolean; position: number }[]>(
      "GET",
      `/api/v1/menu/products/${productId}/price-options`,
    ),
  replacePriceOptions: (productId: string, body: { options: { id?: string; name: string; price_cents: number; is_active: boolean; position: number }[] }) =>
    retailCall<unknown>("PUT", `/api/v1/menu/products/${productId}/price-options`, body),
  modifierGroups: () =>
    retailCall<import("@ai-pos/shared-types").ModifierGroup[]>("GET", "/api/v1/menu/modifier-groups"),
  createModifierGroup: (body: import("@ai-pos/shared-types").ModifierGroupInput) =>
    retailCall<import("@ai-pos/shared-types").ModifierGroup>("POST", "/api/v1/menu/modifier-groups", body),
  updateModifierGroup: (id: string, body: import("@ai-pos/shared-types").ModifierGroupInput) =>
    retailCall<import("@ai-pos/shared-types").ModifierGroup>("PUT", `/api/v1/menu/modifier-groups/${id}`, body),
  duplicateModifierGroup: (id: string) =>
    retailCall<import("@ai-pos/shared-types").ModifierGroup>("POST", `/api/v1/menu/modifier-groups/${id}/duplicate`, {}),
  deleteModifierGroup: (id: string, detach = false) =>
    retailCall<unknown>("DELETE", `/api/v1/menu/modifier-groups/${id}${detach ? "?detach=true" : ""}`),
  setProductModifierGroups: (productId: string, body: { group_ids: string[] }) =>
    retailCall<unknown>("PUT", `/api/v1/menu/products/${productId}/modifier-groups`, body),
  modifierTemplates: () =>
    retailCall<
      {
        key: string;
        name: string;
        min_select: number;
        max_select: number;
        options: string[];
        present: boolean;
      }[]
    >("GET", "/api/v1/menu/modifier-templates"),
  createModifierFromTemplate: (body: { key: string }) =>
    retailCall<import("@ai-pos/shared-types").ModifierGroup>("POST", "/api/v1/menu/modifier-groups/from-template", body),
  pharmacyProduct: (id: string) => retailCall<PharmacyProductDetail>("GET", `/api/v1/pharmacy/products/${id}`),
  pharmacyProducts: async (q: string) => {
    const rows = listRows(
      await retailCall<(ProductRow & { product_id?: string })[] | { rows?: (ProductRow & { product_id?: string })[] }>(
        "GET",
        `/api/v1/pharmacy/products${query({ q, limit: 50 })}`,
      ),
    );
    return rows.map((row) => ({ ...row, id: row.id || row.product_id || "" }));
  },
  releaseLot: (id: string, reason: string) =>
    retailCall<unknown>("POST", `/api/v1/pharmacy/lots/${id}/release`, { reason, confirm: true }),
  quarantineLot: (id: string, reason: string) => retailCall<unknown>("POST", `/api/v1/pharmacy/lots/${id}/quarantine`, { reason }),
  clearQuarantine: (id: string, reason: string) =>
    retailCall<unknown>("POST", `/api/v1/pharmacy/lots/${id}/clear-quarantine`, { reason, confirm: true }),
  supplierReturn: (body: Record<string, unknown>) => retailCall<unknown>("POST", "/api/v1/pharmacy/supplier-returns", body),
  recall: (body: Record<string, unknown>) => retailCall<unknown>("POST", "/api/v1/pharmacy/recalls", body),
  lotEvents: (id: string) => retailCall<{ action: string; created_at: string; reason: string | null }[]>("GET", `/api/v1/pharmacy/lots/${id}/events`),
};

/** Ledger movement row from `GET /api/v1/inventory/movements` (aligned with shared `StockMovement`). */
export interface MovementRow {
  id: string;
  product_id: string;
  sku: string;
  product_name: string;
  store_id: string;
  store_code: string;
  serial_number_id?: string | null;
  movement_type: string;
  quantity: number;
  quantity_after: number;
  reference_type: string;
  reference_id: string | null;
  reason_code?: string | null;
  user_name: string | null;
  note: string;
  created_at: string;
}

export interface ProductRow {
  id: string;
  sku: string;
  name: string;
  barcode?: string | null;
  price_cents: number;
  currency?: string;
  is_active?: boolean;
  category?: string | null;
  category_id?: string | null;
  sub_category?: string | null;
  brand?: string | null;
  stock_quantity?: number;
  /** Present when the catalogue payload includes recipe linkage. */
  has_recipe?: boolean;
  /** Active priced portions when the API returns them with the product. */
  price_options?: import("@ai-pos/shared-types").MenuPriceOption[];
  thumb_url?: string | null;
  image_url?: string | null;
  item_type?: import("@ai-pos/shared-types").ItemType;
  sold_by_weight?: boolean;
  is_ingredient?: boolean;
  /** Recipe unit cost when the list payload includes it; otherwise the table shows an em dash. */
  unit_cost_cents?: number | null;
  updated_at?: string;
}

export interface SubCategoryRow {
  id: string;
  category_id?: string;
  name: string;
  code: string;
  description?: string;
  is_active?: boolean;
  product_count: number;
  display_order?: number;
}

export interface CategoryAssignedModel {
  id: string;
  name: string;
  brand_name: string;
  sub_category_name: string;
}

export interface CategoryRow {
  id: string;
  name: string;
  code: string;
  description: string;
  is_active?: boolean;
  product_count: number;
  created_at?: string;
  display_order?: number;
  image_key?: string | null;
  product_kinds?: string[];
  form_policy?: string;
  sub_categories: SubCategoryRow[];
}

export interface NamedRow {
  id: string;
  name: string;
  code: string;
  description: string;
  is_active?: boolean;
  product_count?: number;
}

export interface CatalogueImage {
  id: string;
  url: string;
  thumb_url: string;
  position: number;
  is_primary: boolean;
}

export interface BrandRow extends NamedRow {
  sub_category_ids?: string[];
  model_count?: number;
  created_at?: string;
}

export interface VariantMatrix {
  axes: { key: string; values: string[] }[];
  cells: {
    attributes: Record<string, string>;
    product_id: string;
    sku: string;
    barcode: string;
    price_cents: number;
    cost_cents?: number | null;
    on_hand: number;
    is_active?: boolean;
  }[];
}

export interface ModelRow extends NamedRow {
  brand_id: string;
  brand_name: string;
  sub_category_id: string;
}

export interface UnitRow {
  id: string | null;
  code: string;
  name: string;
  short_name: string;
  factor: number;
  is_system: boolean;
  is_active: boolean;
  products: number;
}

/** Matrix row from GET /api/v1/pricing/matrix (shared contract). */
export type PricingRow = import("@ai-pos/shared-types").PricingRow;

/** Enriched pricing table row used by the desktop Pricing tab UI. */
export interface PricingDisplayRow extends PricingRow {
  thumb_url?: string | null;
  image_url?: string | null;
  is_active?: boolean;
  has_recipe?: boolean;
  price_options?: import("@ai-pos/shared-types").MenuPriceOption[];
  unit_cost_cents?: number | null;
  updated_at?: string | null;
}

export type PriceListScope = "customer" | "group" | "store" | "global";
export type PriceListStatus = "active" | "scheduled" | "expired" | "off";

export interface PriceListRow {
  id: string;
  name: string;
  scope: PriceListScope | string;
  scope_id?: string | null;
  scope_name?: string | null;
  currency?: string;
  priority?: number;
  items?: number;
  is_active: boolean;
  valid_from: string | null;
  valid_to: string | null;
  status?: PriceListStatus | string;
}

export interface PriceListItemRow {
  product_id: string;
  sku: string;
  name: string;
  retail_price_cents: number;
  price_cents: number | null;
  discount_bps: number | null;
  min_qty: number;
  volume_breaks: { min_qty: number; price_cents: number }[];
}

export interface PriceListDetail extends PriceListRow {
  lines: PriceListItemRow[];
}

export interface PriceListGroupRow {
  id: string;
  name: string;
  default_tier: string | null;
  default_discount_bps: number;
  payment_terms: string | null;
  is_active: boolean;
  members: number;
  price_lists: number;
}

export interface PriceListCustomerRow {
  id: string;
  name: string;
  company_name?: string | null;
  code?: string | null;
}

export interface BatchRow {
  id: string;
  batch_number: string;
  store_name: string;
  supplier_name: string | null;
  status: string;
  units_remaining: number;
  units_sold: number;
}

export interface BatchDetail {
  id: string;
  batch_number: string;
  items: {
    id: string;
    product_id: string;
    product_name: string;
    sku: string;
    quantity_remaining: number;
    expiry_date: string | null;
    manufacturer_lot?: string | null;
    lot_status?: string | null;
  }[];
}

export interface ExpiringRow {
  batch_item_id: string;
  product_name: string;
  sku: string;
  store_code: string;
  expiry_date: string;
  days_left: number;
  quantity_remaining: number;
}

/** Canonical replenishment run — same as Business Pro / shared-types. */
export type RunRow = ReplenishmentRun;

export interface CountSummary {
  id: string;
  number: string;
  store_name: string;
  status: string;
  category_name: string | null;
}

export interface CountDetail extends CountSummary {
  lines: {
    product_id: string;
    sku: string;
    name: string;
    counted_qty: number | null;
    expected_qty: number | null;
    variance: number | null;
  }[];
  can_review: boolean;
}

/** Purchase order from `/api/v1/inventory/purchase-orders` (aligned with shared `PurchaseOrder`). */
export interface PurchaseOrder {
  id: string;
  number: string;
  supplier_name: string;
  destination_store_id: string;
  destination_store_code?: string;
  destination_store_name: string;
  status: import("@ai-pos/shared-types").PurchaseOrderStatus | string;
  notes: string;
  expected_at?: string | null;
  ordered_at?: string | null;
  received_at?: string | null;
  created_at?: string;
  created_by_name?: string | null;
  total_cost_cents: number;
  lines: {
    id: string;
    product_id: string;
    sku?: string;
    name: string;
    is_serialized?: boolean;
    quantity_ordered: number;
    quantity_received: number;
    unit_cost_cents: number;
    lot_controlled?: boolean;
  }[];
  receipts?: {
    id: string;
    number: string;
    store_id: string;
    received_by_name: string | null;
    note: string;
    created_at: string;
    lines: { purchase_order_line_id: string; product_id: string; quantity: number }[];
  }[];
}

/** Canonical transfer document — same as Business Pro / shared-types. */
export type Transfer = StockTransfer;
export type TransferDetail = StockTransfer;

export interface StoreRow {
  id: string;
  code: string;
  name: string;
}

export interface SerialSearch {
  match: string;
  hint: string | null;
  rows: { id: string; product_name: string | null; sku: string | null; store_code: string; value: string; status: string }[];
}

/** Canonical recipe list/detail shape from `/api/v1/recipes` (aligned with shared `Recipe`). */
export interface RecipeDetail {
  product_id: string;
  product_name: string;
  price_cents: number;
  sold_by_weight: boolean;
  yield_quantity: number;
  notes: string | null;
  lines: {
    ingredient_id: string;
    ingredient_name: string;
    sku?: string;
    quantity: number;
    sold_by_weight: boolean;
    unit_cost_cents?: number | null;
    cost_cents: number;
    cost_estimated?: boolean;
  }[];
  batch_cost_cents: number;
  unit_cost_cents: number;
  margin_bps: number | null;
  cost_estimated: boolean;
  updated_at: string | null;
}
