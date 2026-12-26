import {
  Capability,
  PRICE_TIER_LABELS,
  Permission,
  formatMoney,
  fromPriceCents,
  noMatchesMessage,
  requiresPriceOption,
  parseEmbeddedBarcode,
  resolveUnitPrice,
  unpaidItems,
  type ModifierChoice,
  type PaymentMethod,
  type PriceTier,
  type DiningArea,
  type Order,
  type ProductUpsert,
  type Promotion,
} from "@ai-pos/shared-types";
import { useLocale } from "@ai-pos/ui";
import {
  AlertTriangle,
  ChevronRight,
  ChevronUp,
  FileText,
  Gift,
  PauseCircle,
  Percent,
  ReceiptText,
  ScanLine,
  Send,
  ShoppingCart,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CurrencyAmount } from "../../components/CurrencyAmount";
import { ManagerApprovalModal } from "../../components/ManagerApprovalModal";
import { DrawerHeader } from "../../components/shell/Drawer";
import type { SyncState } from "../../components/shell/HeaderBar";
import { POS_DOCKED_QUERY, useRegisterLayout } from "../../components/RegisterLayout";
import { PageFrame } from "../../components/shell/RegisterShell";
import { SearchInput } from "../../components/shell/SearchInput";
import { useShell, useShellPage } from "../../components/shell/ShellContext";
import { ui } from "../../components/shell/tokens";
import { useCapabilities } from "../../lib/capabilities";
import { categoryChips, searchLabel, searchPlaceholder } from "../../lib/industry";
import { retailCall } from "../../lib/retailClient";
import { inTauri, openCashDrawer, openDocumentPdf, recordCashMovement, refreshSeries, terminalAllocationBalances, type RegisterCustomer } from "../../lib/tauri";
import { allocationMap, withTerminalAllocation } from "./allocationBalance";
import { OpenDrawerButton } from "../audit/OpenDrawerButton";
import { logItemVoid } from "../audit/registerAudit";
import type { CashierSession } from "../auth/session";
import { loadPrinter, printReceipt } from "../printing/print";
import { asGiftReceipt, type ReceiptDoc } from "@ai-pos/receipt";
import { exchangeByDate, saleReceipt } from "../printing/saleReceipt";
import { onDisplayReady, publishDisplay, republishDisplay } from "../display/displayChannel";
import { activeShiftId } from "../shifts/shift";
import { invoiceNumber } from "../returns/returnMath";
import { BarcodeWedge } from "./BarcodeWedge";
import { BranchCheckModal } from "./BranchCheckModal";
import { BulkImeiModal } from "./BulkImeiModal";
import {
  applyCart,
  cartRows,
  cartTier,
  cartTotals,
  emptyCart,
  lineCharge,
  manualDiscountCents,
  type CartAction,
  type CartLine,
  type CartRow,
  type CartState,
} from "./cart";
import { DiscountModal } from "./DiscountModal";
import { GiftCardSellModal } from "./GiftCardSellModal";
import { CartList } from "./CartList";
import { CategoryScroller } from "./CategoryScroller";
import { GrocerySuggestions } from "./GrocerySuggestions";
import { CheckoutSidebar } from "./CheckoutSidebar";
import { CATALOGUE_SYNC_EVENT, catalogAfterFailure, catalogAfterRefresh, loadCatalog, localCatalog, openingCatalog, sellableProductCount, store, useCatalogUpdates, type Catalog } from "./catalog";
import { CancelOrderDialog } from "./fnb/CancelOrderDialog";
import { needsCancelApproval, sessionCancelStage } from "./fnb/cancelOrder";
import { OrderModeBar } from "./fnb/OrderModeBar";
import {
  attachForPayment,
  closeSession,
  dispatchKitchen,
  listSessions,
  markSent,
  mirrorCart,
  modifiersOf,
  priceOptionOf,
  allocateOrderTag,
  isPlaceholderTag,
  occupyAreas,
  openSession,
  packAddress,
  unpackAddress,
  saveSession,
  serviceTypeOf,
  type OrderMode,
  type SessionItem,
  type TableSession,
  type TicketDetails,
} from "./fnb/tableSessions";
import { invoiceOf, preparePermittedBatch, submitCharge, submitQuote, thrownMessage, type ChargeBatch } from "./checkout";
import { registerHeaderStatus } from "./registerStatus";
import { activeStore, businessTax, customerTax, taxConfigurationRequired, useBusinessCurrency } from "./currency";
import { useRegisterConnection } from "../sync/registerConnection";
import { RentModal } from "./RentModal";
import { refreshPricing } from "./customerPricing";
import { CreditCustomerModal, CustomerBar, GuestLookup } from "./CustomerBar";
import { ServedByPicker } from "./ServedByPicker";
import { listenForTableEvents } from "../orders/tableSync";
import { sessionKitchenFromLive } from "./fnb/kitchenLiveStatus";
import { linesBelowFloor, loadFloors, type Floor } from "./floors";
import { holdCart } from "./held";
import { HeldCartsModal } from "./HeldCartsModal";
import { SerialPickerModal } from "./SerialPickerModal";
import { ModeSwitch } from "./ModeSwitch";
import { OpenPriceModal } from "./OpenPriceModal";
import { QuantityModal } from "./QuantityModal";
import { WeighModal } from "./WeighModal";
import { ComboBuilderModal } from "./ComboBuilderModal";
import { ModifierPickerModal } from "./ModifierPickerModal";
import { PriceOptionModal } from "./PriceOptionModal";
import { combosFor, groupsFor, loadCachedMenu, useMenu } from "./menu";
import { OrderRequestError, ordersApi, queueOfflineOrder, queueOrderVoid } from "../orders/ordersClient";
import { serviceCharge, takeSettlement, type SettlementIntent } from "../orders/settlement";
import { receiptOutput, setReceiptOutput } from "../restaurant/splitReceipts";
import { TipRow } from "../orders/TipRow";
import { PriceOverrideModal } from "./PriceOverrideModal";
import { CatalogSkeleton } from "./CatalogSkeleton";
import { CatalogueViewToggle } from "./CatalogueViewToggle";
import { ModelListRow, ProductListRow } from "./CatalogueRows";
import { catalogueLayoutClass } from "./cataloguePresentation";
import { ProductCard, type TierPreview } from "./ProductCard";
import { useCatalogueView } from "./useCatalogueView";
import { ProductDetailsModal } from "./ProductDetailsModal";
import { CouponRow } from "./CouponRow";
import { customerCoupons } from "../../lib/api";
import { loadPromotions, withPromotions, type IssuedVoucher } from "./promotions";
import { QuoteModal } from "./QuoteModal";
import { buildSalesOrder, submitSalesOrder } from "./salesOrder";
import { buildQuote, type ChargeRequest } from "./queue";
import { SaleSummary } from "./SaleSummary";
import { TenderPanel } from "./TenderPanel";
import { ReceiptConfirmationModal } from "./ReceiptConfirmationModal";
import {
  buildReceiptPrompt,
  canDownloadReceiptPdf,
  kickDrawerForCashSale,
  openReceiptPrompt,
  type ReceiptPrompt,
} from "./receiptConfirmation";
import { emptyPayment, planTenders, splitEqually, tenderOptions, type PaymentDraft } from "./tenders";
import { useProductSearch } from "./useProductSearch";
import { useRejectedSyncCount, useSyncEngine } from "./useSyncEngine";
import { takeExchange, type ExchangeIntent } from "./exchange";
import { groupHits, inactiveSaleMessage, modelGroup, type ModelGroup } from "./variants";
import { ModelCard, VariantPickerModal } from "./VariantPicker";
import { syncWholesaleCaches, verifyManager } from "./wholesaleClient";

interface CheckoutPageProps {
  session: CashierSession;
}

/** Product cards rendered at once; supermarket catalogs run to tens of thousands of SKUs. */
const GRID_LIMIT = 120;

const SALE_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: "Cash",
  card: "Card",
  transfer: "Transfer",
  store_credit: "Store credit",
  on_account: "On-account",
  cheque: "Cheque",
  deposit: "Deposit",
  qr: "QR",
  loyalty: "Loyalty points",
  trade_in: "Trade-in",
  channel: "Delivery app",
  bnpl: "Pay later",
  gift_card: "Gift card",
  cod: "Cash on delivery",
  credit: "Credit",
};

interface CreditApprovalState {
  approvedById: string;
  approverName: string;
  note: string;
}

/** Wholesale price shown on a search card: the tier's base price and its deepest volume break. */
function tierPreview(product: ProductUpsert, tier: PriceTier): TierPreview | null {
  if (tier === "RETAIL") return null;
  const atMoq = resolveUnitPrice(product.price_cents, product.prices, tier, Number.MAX_SAFE_INTEGER);
  const base = resolveUnitPrice(
    product.price_cents,
    product.prices,
    tier,
    (Array.isArray(product.prices) ? product.prices : []).find((row) => row.price_tier === tier)?.min_order_quantity ?? 1,
  );
  if (base.tier === "RETAIL" && atMoq.tier === "RETAIL") return null;
  const prices = Array.isArray(product.prices) ? product.prices : [];
  const row = prices.find((item) => item.price_tier === base.tier);
  const breaks = Array.isArray(row?.volume_discounts) ? row.volume_discounts : [];
  const deepest = [...breaks].sort((left, right) => right.min_qty - left.min_qty)[0];
  return {
    base: base.price_cents,
    label: `${PRICE_TIER_LABELS[base.tier]}${row && row.min_order_quantity > 1 ? ` · min ${row.min_order_quantity}` : ""}`,
    best: deepest ? `${deepest.min_qty}+` : null,
  };
}

function portionOf(item: {
  price_option_id?: string | null;
  price_option_name?: string | null;
  price_option_cents?: number | null;
}): { priceOption: { id: string; name: string; price_cents: number } } | Record<string, never> {
  if (!item.price_option_id || !item.price_option_name || item.price_option_cents == null) return {};
  return {
    priceOption: { id: item.price_option_id, name: item.price_option_name, price_cents: item.price_option_cents },
  };
}

function portionJson(item: {
  price_option_id?: string | null;
  price_option_name?: string | null;
  price_option_cents?: number | null;
}): string | null {
  const portion = portionOf(item);
  return "priceOption" in portion ? JSON.stringify(portion.priceOption) : null;
}

/** Catalog row for a dish already on a table, or a stand-in when this register has not synced that product yet. */
function dishProduct(
  item: { product_id: string; product_name: string; unit_price_cents: number },
  products: ProductUpsert[],
  storeId: string,
  currencyCode: string,
): ProductUpsert {
  return (
    products.find((product) => product.id === item.product_id) ?? {
      id: item.product_id,
      store_id: storeId,
      sku: "ORDER",
      barcode: item.product_id,
      name: item.product_name,
      category: "Menu",
      price_cents: item.unit_price_cents,
      currency: currencyCode,
      is_serialized: false,
      stock_quantity: 0,
      is_service: true,
      is_stock_tracked: false,
      item_type: "MADE_TO_ORDER",
      tax_category: "STANDARD",
    }
  );
}

function withPending(state: CartState, items: SessionItem[], products: ProductUpsert[], storeId: string, currencyCode: string): CartState {
  return items.reduce((current, item) => {
    if (item.kitchen_status !== "PENDING") return current;
    const product = dishProduct(item, products, storeId, currencyCode);
    const modifiers = modifiersOf(item);
    const priceOption = priceOptionOf(item);
    const added = applyCart(current, {
      type: "add_product",
      product,
      priceSnapshotCents: item.unit_price_cents,
      ...(priceOption ? { priceOption } : {}),
      ...(modifiers.length > 0 ? { modifiers } : {}),
      ...(item.note ? { instruction: item.note } : {}),
      ...(item.skip_recipe || product.sell_without_recipe === true ? { skipRecipe: true } : {}),
    });
    if (added.error) return current;
    if (item.quantity <= 1) return added.state;
    const line = added.state.lines[added.state.lines.length - 1];
    if (!line) return added.state;
    const packed = applyCart(added.state, { type: "set_packs", lineId: line.lineId, packs: item.quantity });
    return packed.error ? added.state : packed.state;
  }, state);
}

const headerChip =
  "inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-zinc-200 bg-white px-2.5 text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800";
const headerIcon =
  "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-600 transition-colors hover:border-primary-500 hover:text-primary-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200";

export function CheckoutPage({ session }: CheckoutPageProps) {
  const currency = useBusinessCurrency();
  const { density } = useRegisterLayout();
  const { view: catalogueView, setView: chooseCatalogueView } = useCatalogueView(session.user.id);
  const { t } = useLocale();
  const [catalog, setCatalog] = useState<Catalog>(() => openingCatalog());
  const [allocations, setAllocations] = useState<Map<string, number> | null>(null);
  const [allocationFault, setAllocationFault] = useState(false);
  const [catalogLoaded, setCatalogLoaded] = useState(() => openingCatalog().products.length > 0);
  const [syncingCatalog, setSyncingCatalog] = useState(false);
  const [cart, setCart] = useState<CartState>(emptyCart);
  const cartRef = useRef<CartState>(emptyCart);
  const [payment, setPayment] = useState<PaymentDraft>(emptyPayment);
  const [creditApproval, setCreditApproval] = useState<CreditApprovalState | null>(null);
  const [askCredit, setAskCredit] = useState(false);
  const [creditPicker, setCreditPicker] = useState(false);
  const [overrideRow, setOverrideRow] = useState<CartRow | null>(null);
  const [ageLines, setAgeLines] = useState<CartLine[] | null>(null);
  const [discountFor, setDiscountFor] = useState<{ lines: CartLine[]; title: string } | null>(null);
  const [giftCardOpen, setGiftCardOpen] = useState(false);
  const [rentalIds, setRentalIds] = useState<Set<string>>(new Set());
  const [rentOnly, setRentOnly] = useState<Set<string>>(new Set());
  const [rentChoice, setRentChoice] = useState<ProductUpsert | null>(null);
  const [rentFor, setRentFor] = useState<ProductUpsert | null>(null);
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [pendingSerial, setPendingSerial] = useState<ProductUpsert | null>(null);
  const [openPriceFor, setOpenPriceFor] = useState<ProductUpsert | null>(null);
  const [quantityFor, setQuantityFor] = useState<ProductUpsert | null>(null);
  const [quantityEdit, setQuantityEdit] = useState<{
    lineId: string;
    quantity: number;
    optionId: string;
    choices: ModifierChoice[];
    instruction: string;
    skipRecipe?: boolean;
  } | null>(null);
  const [weighFor, setWeighFor] = useState<ProductUpsert | null>(null);
  const [modifierFor, setModifierFor] = useState<ProductUpsert | null>(null);
  const [priceFor, setPriceFor] = useState<ProductUpsert | null>(null);
  const [priceEdit, setPriceEdit] = useState<{
    lineId: string;
    quantity: number;
    optionId: string;
    choices: ModifierChoice[];
    instruction: string;
    skipRecipe?: boolean;
  } | null>(null);
  const [modifierEdit, setModifierEdit] = useState<{ lineId: string; quantity: number; choices: ModifierChoice[]; instruction: string } | null>(null);
  const [comboFor, setComboFor] = useState<ProductUpsert | null>(null);
  const menu = useMenu();
  const [floors, setFloors] = useState<Map<string, Floor>>(new Map());
  const [floorRow, setFloorRow] = useState<CartRow | null>(null);
  const [bulkFor, setBulkFor] = useState<ProductUpsert | null>(null);
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [branchCheck, setBranchCheck] = useState<{ product: ProductUpsert | null } | null>(null);
  const [details, setDetails] = useState<{ product: ProductUpsert; variants: ProductUpsert[]; title?: string; perVariant?: boolean } | null>(null);
  const [heldOpen, setHeldOpen] = useState(false);
  const [lastReceipt, setLastReceipt] = useState<{ doc: ReceiptDoc; saleId: string } | null>(null);
  const [receiptAsk, setReceiptAsk] = useState<ReceiptPrompt | null>(null);
  const [charging, setCharging] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [category, setCategory] = useState<string | null>(null);
  const [chargeError, setChargeError] = useState<string | null>(null);
  const batchRef = useRef<ChargeBatch | null>(null);
  const chargeLock = useRef(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const closeCartRef = useRef<HTMLButtonElement>(null);
  const closeCart = useCallback(() => setCartOpen(false), []);
  const { report, desktop } = useSyncEngine(0);
  const failedSync = useRejectedSyncCount(desktop);
  const connection = useRegisterConnection();
  const apiReachable = !connection.offline;
  const { hits, debouncedQuery, searching, resolve } = useProductSearch(query, catalog.products);

  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [coupon, setCoupon] = useState<string | null>(null);
  const [vouchers, setVouchers] = useState<IssuedVoucher[]>([]);
  const tier = cartTier(cart);
  const pricedLines = useMemo(
    () => withPromotions(cart, promotions, coupon, vouchers),
    [cart, promotions, coupon, vouchers],
  );
  const totals = useMemo(() => cartTotals(pricedLines, customerTax(cart.customer)), [pricedLines, cart.customer]);
  const rows = useMemo(() => cartRows(pricedLines), [pricedLines]);
  const promoSavings = pricedLines.reduce((sum, line) => sum + (line.promotion?.discountCents ?? 0), 0);
  const manualSavings = pricedLines.reduce((sum, line) => sum + manualDiscountCents(line), 0);
  const discountable = pricedLines.filter((line) => !line.giftCardCode && !line.product.sold_by_weight && !line.orderItemId);
  const couponsOffered =
    vouchers.some((row) => row.status === "issued") ||
    (cart.mode === "RETAIL" && promotions.some((promo) => promo.coupon_code !== null));
  const capabilities = useCapabilities();
  const food = capabilities.foodAndBeverage;
  const menuItems = capabilities.profile === "restaurant" || capabilities.profile === "cafe";
  const kitchenOn = capabilities.enabled.has(Capability.Kds);
  const [orderMode, setOrderMode] = useState<OrderMode>("dine_in");
  const [deliveryPay, setDeliveryPay] = useState<null | "now" | "credit" | "cod">(null);
  const [tableSession, setTableSession] = useState<TableSession | null>(null);
  const [floorAreas, setFloorAreas] = useState<DiningArea[]>([]);
  const persistTicket = (row: TableSession) =>
    saveSession(row, session.user.id).then((saved) => {
      if (saved.order_mode === "dine_in" && saved.status !== "CLOSED") {
        setFloorAreas((areas) => occupyAreas(areas, [saved]));
      }
      return saved;
    });
  const sessionRef = useRef<TableSession | null>(null);
  const restoredTicket = useRef(false);
  const tableIdRef = useRef<string | null>(null);
  sessionRef.current = tableSession;
  // Restaurant: a tab handed over from Orders, its automatic service charge, and the tip on top.
  const [settlement, setSettlement] = useState<SettlementIntent | null>(() => takeSettlement());
  const settlementRef = useRef<SettlementIntent | null>(settlement);
  settlementRef.current = settlement;
  const [tipCents, setTipCents] = useState(0);
  const tipsOn = capabilities.enabled.has(Capability.TipsServiceCharge);
  const service = useMemo(
    () =>
      tipsOn
        ? serviceCharge(capabilities.modules.tips_service_charge, settlement?.order ?? null, totals.subtotal, businessTax())
        : { charge: 0, tax: 0 },
    [tipsOn, capabilities.modules, settlement, totals.subtotal],
  );
  const saleTotal = totals.total + service.charge + service.tax;
  const dueCents = saleTotal + (tipsOn ? tipCents : 0);
  const plan = useMemo(() => planTenders(payment, dueCents, cart.customer), [payment, dueCents, cart.customer]);
  const wholesaleOn = capabilities.enabled.has(Capability.WholesalePricing);
  const quotesOn = capabilities.enabled.has(Capability.QuotesLayaway);
  const salesOrdersOn =
    capabilities.enabled.has(Capability.SalesOrders) && session.user.permissions.includes(Permission.SalesOrders);
  const [savingOrder, setSavingOrder] = useState(false);
  const promotionsOn = capabilities.enabled.has(Capability.Promotions);
  const canSellOnAccount =
    capabilities.enabled.has(Capability.B2bCredit) && session.user.permissions.includes(Permission.PosCreditSale);
  const online = !connection.offline;
  const [thanks, setThanks] = useState<string | null>(null);
  const [displayNotice, setDisplayNotice] = useState<string | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [pendingCancel, setPendingCancel] = useState<string | null>(null);
  const showThanks = useCallback((text: string) => {
    setThanks(text);
    window.setTimeout(() => setThanks(null), 6000);
  }, []);
  const showCancelled = useCallback(() => {
    setDisplayNotice("Your order has been cancelled.");
    window.setTimeout(() => setDisplayNotice(null), 6000);
  }, []);

  useEffect(() => {
    const taxPolicy = customerTax(cart.customer);
    const vatIncluded = totals.exclusiveTax === 0 && totals.inclusiveTax > 0;
    const bnpl = payment.choice === "bnpl" ? (payment.bnplIntent ?? null) : null;
    const intent =
      payment.choice === "qr"
        ? (payment.qrIntent ?? null)
        : bnpl?.customerUrl && (bnpl.status === "PENDING" || bnpl.status === "PAID")
          ? { payload: bnpl.customerUrl, status: bnpl.status, amountCents: bnpl.amountCents }
          : null;
    publishDisplay({
      storeName: activeStore().name,
      currency,
      lines: rows.map((row) => ({
        name: row.lines[0]?.description || row.product.name,
        quantity: row.lines.reduce((sum, line) => sum + line.quantity, 0),
        totalCents: row.lines.reduce((sum, line) => sum + lineCharge(line, taxPolicy).line_total_cents, 0),
      })),
      subtotalCents: vatIncluded ? totals.total : totals.subtotal,
      taxCents: totals.tax,
      vatIncluded,
      totalCents: totals.total,
      orderNumber: settlement?.order.number ?? null,
      kitchenStatus: null,
      qr: intent && intent.status !== "CANCELLED" ? { payload: intent.payload, status: intent.status, amountCents: intent.amountCents } : null,
      thanks: rows.length === 0 ? thanks : null,
      notice: rows.length === 0 ? displayNotice : null,
    });
  }, [cart.customer, currency, displayNotice, payment.choice, payment.qrIntent, payment.bnplIntent, rows, settlement, thanks, totals]);

  useEffect(() => onDisplayReady(republishDisplay), []);
  useShellPage(charging, setNotice);
  const { setCatalogSummary, view } = useShell();
  const needsCredit = (plan.overLimitCents > 0 || plan.holdReason !== null) && creditApproval === null;
  const belowFloor = useMemo(() => linesBelowFloor(cart.lines, floors), [cart.lines, floors]);
  const deliveryChoice = food && orderMode === "delivery" && payment.choice !== "channel";
  useEffect(() => {
    if (!deliveryChoice || deliveryPay === null || payment.choice === "channel" || payment.choice === "credit") return;
    const next = deliveryPay === "cod" ? "cod" : deliveryPay === "credit" ? "on_account" : payment.choice === "cod" || payment.choice === "on_account" ? "cash" : payment.choice;
    if (next !== payment.choice) setPayment((current) => ({ ...current, choice: next }));
  }, [deliveryChoice, deliveryPay, payment.choice]);
  const chargeBlocked =
    cart.lines.length === 0 ||
    charging ||
    plan.blocker !== null ||
    needsCredit ||
    belowFloor.length > 0 ||
    (deliveryChoice && deliveryPay === null);
  const categories = useMemo(
    () =>
      [
        ...new Set(
          catalog.products
            .filter((product) => product.is_active !== false && !product.is_ingredient)
            .map((product) => product.category)
            .filter((name): name is string => Boolean(name)),
        ),
      ].sort(
        (left, right) => left.localeCompare(right),
      ),
    [catalog.products],
  );
  const visibleHits = useMemo(
    () => (category === null ? hits : hits.filter((hit) => hit.product.category === category)),
    [hits, category],
  );
  const gridEntries = useMemo(() => groupHits(visibleHits, catalog.products), [visibleHits, catalog.products]);
  const catalogSummary = useMemo(() => {
    if (searching) return "Searching…";
    if (syncingCatalog) return "Syncing catalogue…";
    const counted = debouncedQuery.trim() === "" && category === null ? sellableProductCount(catalog.products) : visibleHits.length;
    const count = `${counted} ${counted === 1 ? "product" : "products"}`;
    const match = debouncedQuery.trim() !== "" ? ` matching "${debouncedQuery.trim()}"` : "";
    const scope = category ? ` in ${category}` : "";
    return `${count}${match}${scope}`;
  }, [searching, syncingCatalog, catalog.products, visibleHits.length, debouncedQuery, category]);
  useEffect(() => {
    setCatalogSummary(catalogSummary);
  }, [catalogSummary, setCatalogSummary]);
  useEffect(() => () => setCatalogSummary(null), [setCatalogSummary]);
  const [picker, setPicker] = useState<{ group: ModelGroup; title?: string } | null>(null);
  const [exchange, setExchange] = useState<ExchangeIntent | null>(() => takeExchange());

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (view !== "checkout") return;
      if (event.key === "Escape" && document.querySelector(".modal-backdrop") === null) {
        setCartOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [view]);

  useEffect(() => {
    if (!cartOpen || window.matchMedia(POS_DOCKED_QUERY).matches) return;
    closeCartRef.current?.focus();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [cartOpen]);

  useEffect(() => {
    setChargeError(null);
  }, [cart.lines, payment]);

  const dispatch = useCallback((action: CartAction): boolean => {
    try {
      const result = applyCart(cartRef.current, action);
      if (result.error !== null) {
        setNotice(result.error);
        return false;
      }
      cartRef.current = result.state;
      setCart(result.state);
      if (result.notice !== null) setNotice(result.notice);
      return true;
    } catch {
      setNotice("This item could not be added.");
      return false;
    }
  }, []);

  const reloadCatalog = useCallback(async () => {
    setSyncingCatalog(true);
    try {
      const local = await localCatalog();
      if (local && local.products.length > 0) {
        setCatalog((current) => {
          const refreshed = catalogAfterRefresh(current.products, local);
          if (refreshed.products.length > 0) return refreshed;
          return local;
        });
        setCatalogLoaded(true);
        return;
      }
      const next = await loadCatalog();
      setCatalog((current) => {
        const refreshed = catalogAfterRefresh(current.products, next);
        if (refreshed.products.length > 0) return refreshed;
        return local ?? refreshed;
      });
    } catch (error) {
      const fallback = await localCatalog();
      setCatalog((current) => catalogAfterFailure(current.products, fallback, error));
    } finally {
      setSyncingCatalog(false);
      setCatalogLoaded(true);
    }
  }, []);

  useCatalogUpdates(reloadCatalog);

  useEffect(() => {
    setCatalog((current) => {
      if (current.products.every((product) => product.currency === currency)) return current;
      return { ...current, products: current.products.map((product) => ({ ...product, currency })) };
    });
  }, [currency]);

  useEffect(() => {
    if (view !== "checkout") return;
    void reloadCatalog();
  }, [view, reloadCatalog]);

  useEffect(() => {
    void reloadCatalog();
    void syncWholesaleCaches().catch(() => undefined);
    if (inTauri()) void refreshSeries().catch(() => undefined);
    void loadFloors().then(setFloors);
  }, [reloadCatalog]);

  useEffect(() => {
    if (!promotionsOn) return;
    const load = () => void loadPromotions().then((rows) => setPromotions(Array.isArray(rows) ? rows : []));
    load();
    window.addEventListener(CATALOGUE_SYNC_EVENT, load);
    return () => window.removeEventListener(CATALOGUE_SYNC_EVENT, load);
  }, [promotionsOn]);

  useEffect(() => {
    const customerId = cart.customer?.id;
    if (!customerId) {
      setVouchers([]);
      return;
    }
    void customerCoupons(customerId)
      .then(setVouchers)
      .catch(() => setVouchers([]));
  }, [cart.customer?.id]);

  useEffect(() => {
    if (!wholesaleOn && cart.mode === "WHOLESALE") dispatch({ type: "set_mode", mode: "RETAIL" });
  }, [wholesaleOn, cart.mode]);

  useEffect(() => {
    if (payment.choice === "on_account" && cart.customer?.customer_type !== "WHOLESALE") {
      setPayment((current) => ({ ...current, choice: "cash" }));
    }
  }, [cart.customer, payment.choice]);

  useEffect(() => {
    setCreditApproval(null);
  }, [cart.customer?.id]);

  // Contract prices for the attached customer: cached ones price at once, a fresh copy re-prices when it lands.
  const attachedId = cart.customer?.id ?? null;
  useEffect(() => {
    if (attachedId === null || connection.offline) return;
    let current = true;
    void refreshPricing(attachedId).then((pricing) => {
      if (current && pricing) dispatch({ type: "refresh_prices" });
    });
    return () => {
      current = false;
    };
  }, [attachedId, connection.offline, dispatch]);

  const resetSale = useCallback(() => {
    batchRef.current = null;
    const openId = sessionRef.current?.id;
    if (openId) void closeSession(openId);
    sessionRef.current = null;
    setTableSession(null);
    const next = { ...emptyCart, mode: cartRef.current.mode };
    cartRef.current = next;
    setCart(next);
    setPayment(emptyPayment);
    setCreditApproval(null);
    setCartOpen(false);
    setCoupon(null);
  }, []);

  const submitCancellation = useCallback((reason: string, approvedById: string | null) => {
    const current = sessionRef.current;
    if (!current) return;
    const orderId = current.server_order_id;
    const finish = () => {
      resetSale();
      showCancelled();
      setNotice("The order was cancelled.");
    };
    if (!orderId) {
      finish();
      return;
    }
    void ordersApi
      .get(orderId)
      .then((order) => ordersApi.voidOrder(order, session.user.id, reason, approvedById))
      .then(finish)
      .catch((caught: unknown) => {
        if (caught instanceof OrderRequestError && caught.offline) {
          void queueOrderVoid({
            id: orderId,
            storeId: current.store_id,
            userId: session.user.id,
            serviceType: serviceTypeOf(current.order_mode),
            openedAt: current.created_at,
            reason,
            items: current.items
              .filter((item) => item.kitchen_status !== "VOIDED")
              .map((item) => ({
                id: item.id,
                product_id: item.product_id,
                quantity: item.quantity,
                unit_price_cents: item.unit_price_cents,
                sent: item.kitchen_status !== "PENDING" && item.kitchen_status !== "VOIDED",
              })),
          })
            .then(finish)
            .catch(() => setNotice("The cancellation could not be saved. The order is still open."));
          return;
        }
        const message = caught instanceof OrderRequestError ? caught.message : "The order could not be cancelled.";
        setNotice(
          caught instanceof OrderRequestError && caught.code === "already_paid"
            ? "This sale is complete. Refund it from Returns."
            : message,
        );
      });
  }, [resetSale, session.user.id, showCancelled]);

  useEffect(() => {
    if (!food) return;
    let cancelled = false;
    const loadFloor = () => {
      void ordersApi
        .floor(store.id)
        .then((floor) => {
          if (cancelled) return;
          setFloorAreas(
            floor.areas
              .filter((area) => area.is_active)
              .map((area) => ({ ...area, tables: area.tables.filter((table) => table.is_active) })),
          );
        })
        .catch(() => {
          // Keep the last floor plan. One missed refresh should not blank the tables.
        });
    };
    loadFloor();
    const stopLive = listenForTableEvents(store.id, (event) => {
      if (
        event.type === "RESERVATION_CHANGED" ||
        event.type === "TABLE_SESSION_CLOSED" ||
        event.type === "ORDER_STATUS_CHANGED" ||
        event.type === "KDS_ITEM_READY"
      ) {
        loadFloor();
      }
      if (event.type === "ORDER_STATUS_CHANGED" && event.order_id && event.kitchen_status) {
        const mapped = sessionKitchenFromLive(event.kitchen_status);
        const ids = new Set(event.item_ids ?? []);
        const current = sessionRef.current;
        if (!mapped || !current || current.server_order_id !== event.order_id || ids.size === 0) return;
        const next = {
          ...current,
          items: current.items.map((item) => (ids.has(item.id) ? { ...item, kitchen_status: mapped } : item)),
          updated_at: event.updated_at ?? current.updated_at,
        };
        sessionRef.current = next;
        setTableSession(next);
        void persistTicket(next).catch(() => undefined);
      }
    });
    const timer = window.setInterval(loadFloor, 30_000);
    return () => {
      cancelled = true;
      stopLive();
      window.clearInterval(timer);
    };
  }, [food]);

  useEffect(() => {
    if (!food || !catalogLoaded || restoredTicket.current) return;
    restoredTicket.current = true;
    void listSessions(store.id).then((rows) => {
      if (sessionRef.current || cartRef.current.lines.length > 0) return;
      const open = rows.find((row) => row.status === "OPEN" && row.items.some((item) => item.kitchen_status === "PENDING"));
      if (!open) return;
      let state = emptyCart;
      for (const item of open.items) {
        if (item.kitchen_status !== "PENDING") continue;
        const product = dishProduct(item, catalog.products, store.id, currency);
        const modifiers = modifiersOf(item);
        const priceOption = priceOptionOf(item);
        const added = applyCart(state, {
          type: "add_product",
          product,
          quantity: item.quantity,
          lineId: item.id,
          priceSnapshotCents: item.unit_price_cents,
          ...(priceOption ? { priceOption } : {}),
          ...(modifiers.length > 0 ? { modifiers } : {}),
          ...(item.note ? { instruction: item.note } : {}),
          ...(item.skip_recipe || product.sell_without_recipe === true ? { skipRecipe: true } : {}),
        });
        if (!added.error) state = added.state;
      }
      if (state.lines.length === 0) return;
      cartRef.current = state;
      setCart(state);
      sessionRef.current = open;
      setTableSession(open);
      setOrderMode(open.order_mode);
    });
  }, [food, catalogLoaded, currency, catalog.products]);

  useEffect(() => {
    const current = tableSession;
    if (!food || current === null) return;
    if (current.order_mode !== "takeaway" && current.order_mode !== "delivery") return;
    if (!isPlaceholderTag(current.table_number)) return;
    let cancelled = false;
    void allocateOrderTag({ sessionId: current.id, storeId: current.store_id, mode: current.order_mode }).then(async (tag) => {
      if (cancelled || sessionRef.current?.id !== current.id) return;
      if (!isPlaceholderTag(sessionRef.current.table_number)) return;
      const saved = await persistTicket({ ...sessionRef.current, table_number: tag });
      if (cancelled || sessionRef.current?.id !== saved.id) return;
      sessionRef.current = saved;
      setTableSession(saved);
    });
    return () => {
      cancelled = true;
    };
  }, [food, tableSession]);

  useEffect(() => {
    if (!food || sessionRef.current === null) return;
    const current = sessionRef.current;
    const next = mirrorCart(current, cart.lines);
    if (JSON.stringify(next.items) === JSON.stringify(current.items)) return;
    void persistTicket(next).then((saved) => {
      sessionRef.current = saved;
      setTableSession(saved);
    });
  }, [cart.lines, food]);

  const saveAsSalesOrder = async () => {
    setSavingOrder(true);
    try {
      const order = await submitSalesOrder(buildSalesOrder(cartRef.current, session.user.id));
      const waiting = order.lines.reduce((sum, line) => sum + line.backordered, 0);
      resetSale();
      setNotice(
        `Sales order ${order.number} saved for ${order.customer_name}.` +
          (waiting ? ` ${waiting} units are backordered.` : " All stock is reserved.") +
          " It is delivered and invoiced from the portal.",
      );
      void reloadCatalog();
    } catch (caught) {
      setNotice(`Order not saved: ${caught instanceof Error ? caught.message : String(caught)}`);
    } finally {
      setSavingOrder(false);
    }
  };

  const rentalsOn = capabilities.enabled.has(Capability.FashionRental);
  useEffect(() => {
    if (!rentalsOn) return;
    void retailCall<{ product_id: string; enabled: boolean; offer: string }[]>("GET", "/api/v1/rentals/products")
      .then((rows) => {
        setRentalIds(new Set(rows.filter((row) => row.enabled && row.offer !== "SALE").map((row) => row.product_id)));
        setRentOnly(new Set(rows.filter((row) => row.enabled && row.offer === "RENT").map((row) => row.product_id)));
      })
      .catch(() => undefined);
  }, [rentalsOn]);

  useEffect(() => {
    if (!connection.offline || !inTauri()) {
      setAllocations(null);
      setAllocationFault(false);
      return;
    }
    let cancelled = false;
    void terminalAllocationBalances()
      .then((rows) => {
        if (!cancelled) {
          setAllocationFault(false);
          setAllocations(allocationMap(rows));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setAllocationFault(true);
          setAllocations(new Map());
        }
      });
    return () => {
      cancelled = true;
    };
  }, [connection.offline, catalogLoaded]);

  const stamp = useCallback(
    (product: ProductUpsert) => withTerminalAllocation(product, allocations, connection.offline, allocationFault),
    [allocations, allocationFault, connection.offline],
  );

  const select = useCallback(
    (raw: ProductUpsert, askQuantity = false, forceSell = false) => {
      try {
      const product = stamp(raw);
      if (charging) return;
      const blocked = inactiveSaleMessage(product);
      if (blocked) {
        setNotice(blocked);
        return;
      }
      if (!forceSell && rentalIds.has(product.id)) {
        setRentChoice(product);
        return;
      }
      if (product.is_open_price) {
        setOpenPriceFor(product);
        return;
      }
      if (product.sold_by_weight) {
        setWeighFor(product);
        return;
      }
      if (combosFor(menu, product.id).length > 0) {
        setComboFor(product);
        return;
      }
      const priced = product.price_options ?? menu.price_options?.[product.id];
      const portionOnly = requiresPriceOption(priced) && groupsFor(menu, product.id).length === 0 && !(!menuItems && product.has_recipe);
      if (portionOnly) {
        setQuantityEdit(null);
        setQuantityFor(product);
        return;
      }
      if (requiresPriceOption(priced) || (!menuItems && product.has_recipe)) {
        setPriceEdit(null);
        setPriceFor(product);
        return;
      }
      if (groupsFor(menu, product.id).length > 0) {
        setModifierFor(product);
        return;
      }
      if (product.is_serialized) {
        if (cartRef.current.mode === "WHOLESALE") setBulkFor(product);
        else setPendingSerial(product);
        return;
      }
      if (askQuantity) {
        setQuantityFor(product);
        return;
      }
      dispatch({
        type: "add_product",
        product,
        ...(menuItems && product.sell_without_recipe === true ? { skipRecipe: true } : {}),
      });
      } catch (caught) {
        setNotice(caught instanceof Error ? caught.message : "This item could not be added.");
      }
    },
    [charging, dispatch, menu, menuItems, rentalIds, stamp],
  );

  const menuModules = capabilities.enabled.has(Capability.MenuModifiers);
  useEffect(() => {
    if (!menuModules) return;
    void loadCachedMenu();
    const again = () => void loadCachedMenu();
    window.addEventListener(CATALOGUE_SYNC_EVENT, again);
    return () => window.removeEventListener(CATALOGUE_SYNC_EVENT, again);
  }, [menuModules]);

  // A tab handed over from Orders: its unpaid lines become the cart (each keeps its tab line id).
  const settlementLoaded = useRef(false);
  useEffect(() => {
    if (settlement === null || settlementLoaded.current || !catalogLoaded) return;
    settlementLoaded.current = true;
    const wanted = new Set(settlement.itemIds);
    const lines = settlement.order.items.flatMap((item) => {
      const product = catalog.products.find((candidate) => candidate.id === item.product_id);
      return product && wanted.has(item.id)
        ? [
            {
              product,
              quantity: item.quantity,
              modifiers: item.modifiers ?? [],
              components: item.components ?? [],
              orderItemId: item.id,
              skipRecipe: item.skip_recipe === true || product.sell_without_recipe === true,
              unitPriceCents: item.unit_price_cents,
              ...portionOf(item),
            },
          ]
        : [];
    });
    dispatch({ type: "load_order", lines });
    setNotice(`Paying ${settlement.label}.`);
    if (settlement.order.channel_id) {
      setPayment((current) => ({ ...current, choice: "channel", reference: settlement.order.channel_name ?? "" }));
    }
  }, [settlement, catalogLoaded, catalog.products, dispatch]);

  // "Split equally into N" from Orders: once the bill is in the cart, open the guest-by-guest split.
  const splitGuests = useRef(settlement?.guests ?? 0);

  const sentToKitchen = (current: TableSession | null) =>
    current?.items.some((item) => item.kitchen_status !== "PENDING" && item.kitchen_status !== "VOIDED") ?? false;

  const commitService = async (next: TableSession, tableId: string | null) => {
    const saved = await persistTicket(next);
    sessionRef.current = saved;
    setTableSession(saved);
    tableIdRef.current = tableId;
    if (!saved.server_order_id) return saved;
    const street = saved.order_mode === "delivery" ? unpackAddress(saved.address).address.trim() : "";
    const changes = {
      service_type: serviceTypeOf(saved.order_mode),
      table_id: tableId,
      name: saved.guest_name || null,
      note: saved.address || null,
      covers: saved.guest_count,
      ...(saved.order_mode === "delivery"
        ? { delivery_phone: saved.phone.trim() || null, delivery_address: street || null }
        : {}),
      reason: "Changed at the register",
    };
    try {
      const current = await ordersApi.get(saved.server_order_id);
      const updated = await ordersApi.update(current, session.user.id, changes);
      const revised = { ...saved, server_order_id: updated.id, server_revision: updated.revision };
      sessionRef.current = revised;
      setTableSession(revised);
      return await persistTicket(revised);
    } catch (caught) {
      if (caught instanceof OrderRequestError && caught.offline) {
        await queueOfflineOrder(
          {
            id: saved.server_order_id,
            storeId: saved.store_id,
            userId: session.user.id,
            serviceType: serviceTypeOf(saved.order_mode),
            tableId,
            covers: saved.guest_count,
            name: saved.guest_name || null,
            note: saved.address || null,
            ...(saved.order_mode === "delivery"
              ? { deliveryPhone: saved.phone.trim() || null, deliveryAddress: street || null }
              : {}),
            openedAt: saved.created_at,
            items: [],
          },
          false,
        );
        return saved;
      }
      throw caught;
    }
  };

  const sendRound = async () => {
    const current = sessionRef.current;
    if (current === null) {
      setNotice("Choose a table or guest before sending to the kitchen.");
      return;
    }
    const mirrored = mirrorCart(current, cartRef.current.lines);
    const fresh = mirrored.items.filter((item) => item.kitchen_status === "PENDING").map((item) => item.id);
    if (fresh.length === 0) {
      setNotice("These dishes are already with the kitchen. Add another dish to send a new round.");
      return;
    }
    const sent = markSent(mirrored);
    sessionRef.current = sent;
    setTableSession(sent);
    dispatch({ type: "clear" });
    const fired = await dispatchKitchen(sent, session.user.id, tableIdRef.current, fresh);
    const saved = await persistTicket(fired);
    sessionRef.current = saved;
    setTableSession(saved);
    setNotice("Round sent to the kitchen. The table stays open for the next round.");
  };

  const payTable = async () => {
    if (cartRef.current.lines.length === 0) {
      setNotice("Nothing on this order to pay.");
      return;
    }
    let current = sessionRef.current;
    if (current) {
      const unsent = cartRef.current.lines.filter((line) => !line.orderItemId);
      if (unsent.length > 0) {
        const mirrored = mirrorCart(current, cartRef.current.lines);
        const fresh = mirrored.items.filter((item) => item.kitchen_status === "PENDING").map((item) => item.id);
        if (fresh.length > 0) {
          current = await attachForPayment(mirrored, session.user.id, tableIdRef.current, fresh);
          const attached = new Set(fresh);
          const nextLines = cartRef.current.lines.map((line) =>
            attached.has(line.lineId) ? { ...line, orderItemId: line.lineId } : line,
          );
          cartRef.current = { ...cartRef.current, lines: nextLines };
          setCart(cartRef.current);
          sessionRef.current = current;
          setTableSession(current);
        }
      }
      if (current.server_order_id) {
        try {
          const order = await ordersApi.get(current.server_order_id);
          const intent: SettlementIntent = {
            order,
            itemIds: unpaidItems(order).map((item) => item.id),
            label: current.table_number,
          };
          settlementRef.current = intent;
          setSettlement(intent);
          settlementLoaded.current = true;
        } catch {
          // The sale still records from the lines already on this register.
        }
      }
      if (current.order_mode === "dine_in" && current.guest_count >= 2) splitGuests.current = current.guest_count;
      const billed = { ...current, status: "BILL_PRINTED" as const };
      sessionRef.current = billed;
      setTableSession(billed);
      void persistTicket(billed);
    }
    await charge();
  };
  useEffect(() => {
    if (splitGuests.current < 2 || dueCents <= 0 || !settlementLoaded.current) return;
    const guests = splitGuests.current;
    splitGuests.current = 0;
    setPayment((current) => ({ ...current, choice: "split", guests: splitEqually(dueCents, guests) }));
  }, [dueCents]);

  // A size exchange from Returns: apply the voucher it issued and open the picker on the returned model.
  useEffect(() => {
    if (exchange === null || !catalogLoaded) return;
    setPayment((current) => ({
      ...current,
      storeCredit: { code: exchange.voucherCode, balanceCents: exchange.balanceCents },
    }));
    const returned = catalog.products.find((product) => product.id === exchange.productId);
    const group = returned?.product_model_id ? modelGroup(returned.product_model_id, catalog.products) : null;
    if (group) {
      setPicker({
        group: { ...group, variants: group.variants.map((variant) => stamp(variant)) },
        title: `Exchange ${exchange.productName}: choose the replacement`,
      });
    }
    setNotice(`Exchange: store credit ${exchange.voucherCode} is applied to this sale.`);
    setExchange(null);
  }, [exchange, catalog.products, catalogLoaded]);

  /** Enter in the search field or a wedge scan: add the product when the input identifies exactly one. */
  const submitSearch = useCallback(
    async (raw: string) => {
      const value = raw.trim();
      if (charging || value === "") return;
      if (capabilities.enabled.has(Capability.WeighedItems)) {
        const label = parseEmbeddedBarcode(value, capabilities.modules.weighed_items.embedded_barcodes);
        const product = label ? catalog.products.find((item) => item.sold_by_weight && item.plu_code === label.plu) : undefined;
        if (label && product) {
          const blocked = inactiveSaleMessage(product);
          if (blocked) {
            setNotice(blocked);
            return;
          }
          // Price labels carry the line price; the weight is derived from the per-kg price (within a gram).
          const grams =
            label.grams ?? (product.price_cents > 0 ? Math.round(((label.priceCents ?? 0) * 1000) / product.price_cents) : 0);
          dispatch({ type: "add_weighed", product: stamp(product), grams });
          setQuery("");
          return;
        }
      }
      const found = await resolve(value);
      const identifier = found.find((hit) => hit.match === "identifier");
      if (identifier) {
        const status = identifier.serial_status;
        if (status === "sold" || status === "defective") {
          setNotice(`${value} belongs to ${identifier.product.name} and is already ${status}.`);
          return;
        }
        const inactive = inactiveSaleMessage(identifier.product);
        if (inactive) {
          setNotice(inactive);
          return;
        }
        const kind = identifier.serial_kind ?? "serial";
        dispatch({
          type: "add_serials",
          product: stamp(identifier.product),
          serials: [{ value: kind === "serial" ? value.toUpperCase() : value, kind }],
        });
        setQuery("");
        return;
      }
      const exact = found.filter((hit) => hit.match === "exact");
      const chosen = exact.length === 1 ? exact[0] : found.length === 1 ? found[0] : undefined;
      if (chosen) {
        select(chosen.product);
        setQuery("");
        return;
      }
      setNotice(
        found.length === 0
          ? noMatchesMessage(value)
          : `${found.length} products match "${value}". Pick one below or keep typing.`,
      );
    },
    [charging, dispatch, resolve, select, capabilities, catalog.products, stamp],
  );

  const charge = async () => {
    if (chargeBlocked) return;
    if (taxConfigurationRequired()) {
      setNotice("Confirm this branch's tax rate in store settings before selling. Another branch's tax is not used.");
      return;
    }
    const pendingAge = cartRef.current.lines.filter(
      (line) => line.product.minimum_age != null && line.ageCheck?.confirmed !== true,
    );
    if (pendingAge.length > 0) {
      setAgeLines(pendingAge);
      return;
    }
    if (chargeLock.current) return;
    chargeLock.current = true;
    setCharging(true);
    const receiptGuests = Math.max(payment.choice === "split" ? (payment.guests?.length ?? 0) : 0, splitGuests.current);
    const receiptChoice = receiptOutput();
    const providerStatus =
      payment.choice === "card" && payment.cardTerminal && payment.cardManual == null
        ? (payment.cardIntent?.status ?? "PENDING")
        : payment.choice === "qr"
          ? (payment.qrIntent?.status ?? "PENDING")
          : payment.choice === "bnpl"
            ? (payment.bnplIntent?.status ?? "PENDING")
            : null;
    const chargedCart = { ...cartRef.current, lines: withPromotions(cartRef.current, promotions, coupon, vouchers) };
    const request: ChargeRequest = {
      cart: chargedCart,
      couponCode: coupon,
      paymentMethod: plan.paymentMethod,
      tenders: plan.tenders,
      cashierId: session.user.id,
      creditApproval: creditApproval ? { approvedById: creditApproval.approvedById, note: creditApproval.note } : null,
      shiftId: activeShiftId(),
      loyaltyPoints: plan.loyaltyPoints ?? null,
      restaurant:
        settlementRef.current || service.charge || (tipsOn && tipCents)
          ? {
              orderId: settlementRef.current?.order.id ?? null,
              orderItemIds: chargedCart.lines.map((line) => line.orderItemId).filter((id): id is string => Boolean(id)),
              serviceChargeCents: service.charge,
              serviceChargeTaxCents: service.tax,
              tipCents: tipsOn ? tipCents : 0,
            }
          : null,
    };
    try {
    const permitted = await preparePermittedBatch(batchRef.current, request);
    if ("rejected" in permitted) {
      setNotice(`Sale not recorded: ${permitted.rejected}`);
      setChargeError(`Sale not recorded: ${permitted.rejected}`);
      return;
    }
    const batch = permitted;
    batchRef.current = batch;
    const total = dueCents;
    const summary =
      payment.choice === "cash" && plan.changeCents !== null
        ? `Cash sale of ${formatMoney(total, currency)} recorded. Change due ${formatMoney(plan.changeCents, currency)}.`
        : payment.choice === "on_account"
          ? `Sale of ${formatMoney(total, currency)} recorded: ${formatMoney(plan.paidCents, currency)} paid, ${formatMoney(plan.onAccountCents, currency)} on account.`
          : payment.choice === "cod"
            ? `Cash on delivery of ${formatMoney(total, currency)} recorded. The drawer is unchanged until the rider's cash is accepted.`
            : `${SALE_METHOD_LABELS[plan.paymentMethod]} sale of ${formatMoney(total, currency)} recorded.`;
    const saleId = batch.events.find((event) => event.entity_type === "sale")?.payload.client_sale_id;
    const numbered = invoiceOf(batch);
    const invoice = numbered ? ` Invoice ${numbered}.` : typeof saleId === "string" ? ` Invoice ${invoiceNumber(saleId)}.` : "";
    const receipt = saleReceipt({
      number: numbered ?? (typeof saleId === "string" ? invoiceNumber(saleId) : "—"),
      lines: chargedCart.lines,
      totals,
      tenders: plan.tenders,
      onAccountCents: plan.onAccountCents,
      changeCents: plan.changeCents,
      cashier: session.user.full_name,
      servedBy: cartRef.current.associate?.name ?? null,
      customer: cartRef.current.customer,
    });
    const takesCash = plan.tenders.some((tender) => tender.method === "cash" && tender.amount_cents > 0);
    const methodLabel =
      payment.choice === "split"
        ? "Split"
        : [...new Set(plan.tenders.map((tender) => SALE_METHOD_LABELS[tender.method] ?? tender.method))].join(", ") ||
          SALE_METHOD_LABELS[plan.paymentMethod];
    const savedSaleId = typeof saleId === "string" ? saleId : "";
    const askForReceipt = (message: string, outcome: "recorded" | "queued") => {
      setLastReceipt({ doc: receipt, saleId: savedSaleId });
      showThanks(`${receipt.number} · ${formatMoney(receipt.totalCents, currency)}`);
      setReceiptOutput("combined");
      setNotice(message);
      // Print and the drawer use the receipt already built on this register. Neither waits for sync.
      void printReceipt(receipt, { kickDrawer: false }).catch(() => undefined);
      void kickDrawerForCashSale(takesCash, false, { load: loadPrinter, kick: openCashDrawer }).catch(() => undefined);
      const prompt = buildReceiptPrompt(
        {
          id: `${batch.batchId}:${outcome}:${receipt.number}`,
          outcome,
          blocker: plan.blocker,
          providerStatus,
          paidCents: plan.paidCents,
          remainingCents: plan.onAccountCents,
          changeCents: plan.changeCents,
          totalCents: dueCents,
          currency,
          cod: plan.paymentMethod === "cod" || plan.tenders.some((tender) => tender.method === "cod"),
          invoiceNumber: receipt.number,
          customerName: receipt.customer,
          methodLabel,
          saleId: savedSaleId,
          guestCount: receiptGuests,
          receiptOutput: receiptChoice,
          pdfAvailable: canDownloadReceiptPdf(inTauri(), savedSaleId, outcome),
        },
        receipt,
      );
      if (prompt) setReceiptAsk((current) => openReceiptPrompt(current, prompt));
    };
    const einvoiceNote =
      capabilities.enabled.has(Capability.UaeEinvoicing) && cartRef.current.customer?.trn_vat_number
        ? " UAE e-Invoice is pending. This receipt is not provider acceptance."
        : "";
      const outcome = await submitCharge(batch);
      if (outcome.kind === "recorded" || outcome.kind === "queued") {
        setSettlement(null);
        setTipCents(0);
      }
      if (outcome.kind === "recorded" || outcome.kind === "queued") {
        const saved =
          outcome.kind === "recorded"
            ? summary + invoice + einvoiceNote
            : `${summary}${invoice} Saved on this register. It will sync when the server is reachable.${einvoiceNote}`;
        resetSale();
        try {
          askForReceipt(saved, outcome.kind);
          void reloadCatalog();
        } catch {
          setNotice(`${saved} The receipt or drawer could not run. The sale is saved.`);
        }
      } else if (outcome.kind === "rejected") {
        batchRef.current = null;
        setNotice(`Sale not recorded: ${outcome.message}`);
        setChargeError(`Sale not recorded: ${outcome.message}`);
        void reloadCatalog();
      } else {
        setNotice(`Sale not recorded: ${outcome.message} Charge again to retry.`);
        setChargeError(`Sale not recorded: ${outcome.message} Charge again to retry.`);
      }
    } catch (error) {
      const message = thrownMessage(error);
      setNotice(message);
      setChargeError(message);
    } finally {
      chargeLock.current = false;
      setCharging(false);
      void syncWholesaleCaches().catch(() => undefined);
    }
  };

  const statusText = desktop
    ? report.message
    : catalog.source === "api"
      ? "Sales post directly to the API."
      : catalog.products.length > 0
        ? "Showing the last synchronized catalogue."
        : (catalog.message ?? "Loading the catalogue.");

  const itemCount = totals.pieces;
  const itemLabel = `${itemCount} item${itemCount === 1 ? "" : "s"}`;
  const sync: SyncState = desktop
    ? registerHeaderStatus({
        desktop: true,
        sessionMode: session.mode,
        apiReachable,
        pending: report.pending,
        failed: failedSync,
        detail: statusText,
      })
    : { tone: online ? "live" : "offline", label: online ? "Live" : "Offline", title: statusText };

  return (
    <>
      {view === "checkout" ? <BarcodeWedge onScan={(scan) => void submitSearch(scan)} /> : null}
      <PageFrame
        title="Checkout"
        sync={sync}
        leading={
          <GuestLookup
            session={session}
            disabled={charging}
            onAttach={(customer) => dispatch({ type: "attach_customer", customer })}
          />
        }
        actions={
          <>
            {wholesaleOn ? (
              <ModeSwitch mode={cart.mode} disabled={charging} onChange={(mode) => dispatch({ type: "set_mode", mode })} />
            ) : null}
            {capabilities.enabled.has(Capability.GiftCards) ? (
              <button
                type="button"
                disabled={charging}
                onClick={() => setGiftCardOpen(true)}
                title="Sell a gift card"
                className={headerChip}
              >
                <Gift size={14} aria-hidden="true" />
                Gift card
              </button>
            ) : null}
            {cart.mode === "RETAIL" && discountable.length > 1 ? (
              <button
                type="button"
                disabled={charging}
                onClick={() => setDiscountFor({ lines: discountable, title: "the whole sale" })}
                title="Discount the whole sale"
                className={headerChip}
              >
                <Percent size={15} aria-hidden="true" />
                {t("Discount Sale")}
              </button>
            ) : null}
            {lastReceipt ? (
              <button
                type="button"
                disabled={charging}
                aria-label={`Reprint receipt ${lastReceipt.doc.number}`}
                title={`Reprint ${lastReceipt.doc.number}`}
                onClick={() =>
                  void printReceipt(lastReceipt.doc, { kickDrawer: false, manual: true }).then((outcome) =>
                    setNotice(outcome.message ?? `Receipt ${lastReceipt.doc.number} sent to the printer.`),
                  )
                }
                className={headerIcon}
              >
                <ReceiptText size={18} aria-hidden="true" />
              </button>
            ) : null}
            {lastReceipt?.saleId ? (
              <button
                type="button"
                disabled={charging}
                aria-label={`Gift receipt for ${lastReceipt.doc.number}`}
                title="Gift receipt (no prices)"
                onClick={() =>
                  void printReceipt(asGiftReceipt(lastReceipt.doc, lastReceipt.saleId, exchangeByDate()), {
                    kickDrawer: false,
                    manual: true,
                  }).then((outcome) => setNotice(outcome.message ?? `Gift receipt for ${lastReceipt.doc.number} printed.`))
                }
                className={headerIcon}
              >
                <Gift size={18} aria-hidden="true" />
              </button>
            ) : null}
            {lastReceipt?.saleId && inTauri() ? (
              <button
                type="button"
                disabled={charging}
                aria-label="Open A4 tax invoice"
                title="A4 tax invoice (once the sale has synced)"
                onClick={() =>
                  void openDocumentPdf("invoice", lastReceipt.saleId, lastReceipt.doc.number).catch((error: unknown) =>
                    setNotice(error instanceof Error ? error.message : String(error)),
                  )
                }
                className={headerIcon}
              >
                <FileText size={18} aria-hidden="true" />
              </button>
            ) : null}
          </>
        }
        footer={
          <div className="shrink-0 border-t border-zinc-200 bg-white px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 xl:hidden dark:border-zinc-800 dark:bg-zinc-900">
            <button
              type="button"
              aria-controls="current-sale"
              aria-expanded={cartOpen}
              onClick={() => setCartOpen(true)}
              className="flex h-14 w-full items-center gap-3 rounded-xl bg-primary-500 px-4 text-white shadow-lg shadow-primary-500/25 transition-colors hover:bg-primary-600 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary-500/30 active:scale-[0.99]"
            >
              <span className="relative">
                <ShoppingCart size={22} aria-hidden="true" />
                {itemCount > 0 ? (
                  <span className="absolute -right-2.5 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1 text-[0.6875rem] font-bold tabular-nums text-primary-600">
                    {itemCount}
                  </span>
                ) : null}
              </span>
              <span className="text-left leading-tight">
                <span className="block text-xs font-medium text-white/80">{itemLabel}</span>
                <span className="block text-sm font-semibold">{itemCount > 0 ? "Review & charge" : "Open sale"}</span>
              </span>
              <CurrencyAmount cents={dueCents} currency={currency} size="pay" className="ml-auto text-white" />
              <ChevronUp size={20} aria-hidden="true" className="md:rotate-90" />
            </button>
          </div>
        }
        drawer={
          <CheckoutSidebar
            open={cartOpen}
            onDismiss={() => setCartOpen(false)}
            header={
              <DrawerHeader
                compact
                title="Current Sale"
                count={itemLabel}
                className="h-14 px-3"
                toolbar={
                  !capabilities.foodAndBeverage ? (
                    <ServedByPicker
                      storeId={activeStore().id}
                      cashierId={session.user.id}
                      cashierName={session.user.full_name}
                      associate={cart.associate ?? null}
                      disabled={charging}
                      onChange={(associate) => dispatch({ type: "set_associate", associate })}
                    />
                  ) : null
                }
              >
                <button
                  type="button"
                  aria-label={t("Clear sale")}
                  title={t("Clear sale")}
                  disabled={charging || cart.lines.length === 0}
                  onClick={() => {
                    if (cart.lines.length === 0) return;
                    dispatch({ type: "clear" });
                    setNotice(t("Sale cleared."));
                  }}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-red-600 transition-colors hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/40 disabled:opacity-40 dark:text-red-400 dark:hover:bg-red-500/10"
                  data-clear-sale="true"
                >
                  <Trash2 size={18} aria-hidden="true" />
                </button>
                <button
                  ref={closeCartRef}
                  type="button"
                  aria-label="Back to products"
                  onClick={() => setCartOpen(false)}
                  className="-mr-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 xl:hidden dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-white"
                >
                  <X size={20} aria-hidden="true" />
                </button>
              </DrawerHeader>
            }
            customer={
              cart.customer ? (
                <CustomerBar
                  customer={cart.customer}
                  currency={currency}
                  disabled={charging}
                  pendingCents={payment.choice === "on_account" ? plan.onAccountCents : 0}
                  onAttach={(customer: RegisterCustomer | null) => dispatch({ type: "attach_customer", customer })}
                />
              ) : null
            }
            cart={
              <>
              {capabilities.profile === "grocery" ? (
                <div className="px-4 pt-2">
                  <GrocerySuggestions
                    storeId={activeStore().id}
                    productIds={cart.lines.map((line) => line.product.id)}
                    disabled={charging}
                    onAdd={(suggestion) => {
                      const product = catalog.products.find((item) => item.id === suggestion.product_id);
                      if (!product) {
                        setNotice(`${suggestion.name} is not on this register yet.`);
                        return;
                      }
                      dispatch({ type: "add_product", product: stamp(product) });
                    }}
                  />
                </div>
              ) : null}
              {capabilities.modules.bags.enabled && capabilities.modules.bags.fee_cents > 0 ? (
                <div className="px-4 pt-2">
                  <button
                    type="button"
                    disabled={charging}
                    onClick={() => {
                      const bag = catalog.products.find((item) => item.sku === "BAG-FEE");
                      if (!bag) {
                        setNotice("Reload the catalogue to add a bag.");
                        return;
                      }
                      dispatch({ type: "add_product", product: stamp(bag) });
                    }}
                    className="h-12 rounded-2xl border border-zinc-200 px-4 text-sm font-semibold dark:border-white/10"
                  >
                    Add bag · {formatMoney(capabilities.modules.bags.fee_cents, currency)}
                  </button>
                </div>
              ) : null}
              <CartList
                rows={rows}
                currency={currency}
                tier={tier}
                disabled={charging}
                floorFor={(productId) => floors.get(productId)?.floor_cents ?? null}
                onPacks={(lineId, packs) => dispatch({ type: "set_packs", lineId, packs })}
                onUnit={(lineId, unitType) => dispatch({ type: "set_unit", lineId, unitType })}
                onRemove={(item) => {
                  const removed = dispatch(
                    item.groupId !== null ? { type: "remove_group", groupId: item.groupId } : { type: "remove_line", lineId: item.key },
                  );
                  if (removed) logItemVoid(item, cart.mode);
                }}
                onOverride={setOverrideRow}
                onClearOverride={(item) => dispatch({ type: "clear_override", lineIds: item.lines.map((line) => line.lineId) })}
                onAddSerials={(item) => setBulkFor(item.product)}
                modifierMenu={(productId) => {
                  const product = catalog.products.find((row) => row.id === productId);
                  return (
                    groupsFor(menu, productId).length > 0 ||
                    requiresPriceOption(menu.price_options?.[productId]) ||
                    (!menuItems && Boolean(product?.has_recipe))
                  );
                }}
                onCustomize={(item) => {
                  const line = item.lines[0];
                  if (!line || line.orderItemId) return;
                  const options = line.product.price_options ?? menu.price_options?.[line.product.id];
                  if (
                    requiresPriceOption(options) &&
                    groupsFor(menu, line.product.id).length === 0 &&
                    !(!menuItems && (line.product.has_recipe || line.skipRecipe))
                  ) {
                    setQuantityEdit({
                      lineId: line.lineId,
                      quantity: line.quantity,
                      optionId: line.priceOption?.id ?? "",
                      choices: line.modifiers ?? [],
                      instruction: line.instruction ?? "",
                      skipRecipe: line.skipRecipe,
                    });
                    setQuantityFor(line.product);
                    return;
                  }
                  if (requiresPriceOption(options) || (!menuItems && (line.product.has_recipe || line.skipRecipe))) {
                    setPriceEdit({
                      lineId: line.lineId,
                      quantity: line.quantity,
                      optionId: line.priceOption?.id ?? "",
                      choices: line.modifiers ?? [],
                      instruction: line.instruction ?? "",
                      skipRecipe: line.skipRecipe,
                    });
                    setPriceFor(line.product);
                    return;
                  }
                  if (groupsFor(menu, line.product.id).length === 0) return;
                  setModifierEdit({
                    lineId: line.lineId,
                    quantity: line.quantity,
                    choices: line.modifiers ?? [],
                    instruction: line.instruction ?? "",
                  });
                  setModifierFor(line.product);
                }}
                onDuplicate={(item) => {
                  const line = item.lines[0];
                  if (line) dispatch({ type: "duplicate_line", lineId: line.lineId });
                }}
                onApproveFloor={setFloorRow}
                onDiscount={
                  cart.mode === "RETAIL"
                    ? (item) => {
                        const lines = pricedLines.filter((line) => item.lines.some((own) => own.lineId === line.lineId));
                        setDiscountFor({ lines, title: item.product.name });
                      }
                    : undefined
                }
                onClearDiscount={(item) => dispatch({ type: "clear_discounts", lineIds: item.lines.map((line) => line.lineId) })}
              />
              </>
            }
            summary={(foldToggle) => (
              <SaleSummary
                totals={totals}
                currency={currency}
                taxRateBps={businessTax().enforced ? businessTax().standard_rate_bps : null}
                promotionCents={promoSavings}
                discountCents={manualSavings}
                serviceChargeCents={service.charge}
                serviceChargeTaxCents={service.tax}
                tipCents={tipsOn ? tipCents : 0}
                settling={settlement?.label ?? null}
                action={foldToggle}
              />
            )}
            paymentLabel={tenderOptions.find((option) => option.value === payment.choice)?.label ?? "Payment"}
            payment={
              <>
              {tipsOn && cart.lines.length > 0 ? (
                <div className="mb-2">
                  <TipRow
                    billCents={saleTotal}
                    presetsBps={capabilities.modules.tips_service_charge.tip_presets_bps}
                    tipCents={tipCents}
                    currency={currency}
                    disabled={charging}
                    onChange={setTipCents}
                  />
                </div>
              ) : null}
              {deliveryChoice ? (
                <div className="mb-2 grid grid-cols-3 gap-1" role="group" aria-label="Delivery payment">
                  {(
                    [
                      ["now", "Paid now"],
                      ["credit", "Credit"],
                      ["cod", "COD"],
                    ] as const
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={deliveryPay === value}
                      disabled={charging || (value === "credit" && !canSellOnAccount)}
                      title={value === "credit" && !canSellOnAccount ? "Customer credit is not enabled for this register" : undefined}
                      onClick={() => setDeliveryPay(value)}
                      className={`h-10 rounded-xl text-xs font-semibold ${deliveryPay === value ? "bg-primary-500 text-white" : "bg-zinc-100 text-zinc-700 dark:bg-white/10 dark:text-zinc-200"}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              ) : null}
              <TenderPanel
                coupon={
                  couponsOffered
                    ? {
                        applied: coupon !== null,
                        node: <CouponRow promotions={promotions} coupon={coupon} disabled={charging} onChange={setCoupon} />,
                      }
                    : null
                }
                draft={payment}
                plan={plan}
                totalCents={dueCents}
                currency={currency}
                customer={cart.customer}
                canSellOnAccount={canSellOnAccount}
                creditApprover={creditApproval?.approverName ?? null}
                disabled={charging}
                onChange={(draft) => {
                  setPayment(draft);
                  if (draft.choice === "credit") setDeliveryPay("now");
                }}
                onRequestCreditApproval={() => setAskCredit(true)}
                onRequestCreditCustomer={() => setCreditPicker(true)}
                canTradeIn={online && session.user.permissions.includes(Permission.PosTradeIn)}
                cashierId={session.user.id}
                verifyManager={(username, pin) => verifyManager(session, username, pin, Permission.PosPriceOverride)}
                products={catalog.products}
                deliveryChannel={settlement?.order.channel_id ? (settlement.order.channel_name ?? "the delivery app") : null}
              />
              </>
            }
            notices={
              <>
                {/* The cash field itself asks for the amount; other tenders explain what they still need. */}
                {plan.blocker && cart.lines.length > 0 && payment.choice !== "cash" ? (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">{plan.blocker}</p>
                ) : null}
                {chargeError ? (
                  <p className="flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-200">
                    <AlertTriangle size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
                    {chargeError}
                  </p>
                ) : null}
              </>
            }
            footer={
              <div className="flex min-w-0 flex-col gap-2">
                {food ? (
                  <div className="flex min-w-0 gap-2">
                    <OpenDrawerButton
                      disabled={charging}
                      onLogged={setNotice}
                      label={t("Open Drawer")}
                      className={`${ui.secondaryAction} h-11 min-w-0 flex-1 basis-0 rounded-xl px-2 text-xs`}
                    />
                    <button
                      type="button"
                      disabled={charging}
                      title="Hold this sale or recall a held one"
                      onClick={() => setHeldOpen(true)}
                      className={`${ui.secondaryAction} h-11 min-w-0 flex-1 basis-0 rounded-xl px-2 text-xs`}
                    >
                      <PauseCircle size={16} aria-hidden="true" className="shrink-0" />
                      <span className="min-w-0 truncate">{t("Recall")}</span>
                    </button>
                    {kitchenOn ? (
                      <button
                        type="button"
                        disabled={charging || cart.lines.length === 0}
                        title={cart.lines.length === 0 ? "Add dishes before sending a round" : "Send this round to the kitchen"}
                        onClick={() => void sendRound()}
                        className={`${ui.secondaryAction} h-11 min-w-0 flex-1 basis-0 rounded-xl px-2 text-xs`}
                      >
                        <Send size={16} aria-hidden="true" className="shrink-0" />
                        <span className="min-w-0 truncate">{t("Send to Kitchen")}</span>
                      </button>
                    ) : null}
                  </div>
                ) : (
                  <OpenDrawerButton
                    disabled={charging}
                    onLogged={setNotice}
                    className={`${ui.secondaryAction} h-11 w-full rounded-2xl`}
                  />
                )}
              {quotesOn || (salesOrdersOn && cart.mode === "WHOLESALE" && cart.customer !== null) || !food ? (
              <div className="flex gap-2">
                {quotesOn ? (
                  <button
                    type="button"
                    disabled={cart.lines.length === 0 || charging || !online}
                    title={online ? "Reserve the stock and generate a PDF quotation" : "Quotes need a live connection to reserve stock."}
                    onClick={() => setQuoteOpen(true)}
                    className={`${ui.secondaryAction} h-14 w-16 shrink-0 flex-col gap-0.5 rounded-2xl text-[0.6875rem]`}
                  >
                    <FileText size={18} aria-hidden="true" />
                    Quote
                  </button>
                ) : null}
                {salesOrdersOn && cart.mode === "WHOLESALE" && cart.customer !== null ? (
                  <button
                    type="button"
                    disabled={cart.lines.length === 0 || charging || savingOrder || !online}
                    title={online ? "Save as a sales order to deliver and invoice later" : "Sales orders need a live connection."}
                    onClick={() => void saveAsSalesOrder()}
                    className={`${ui.secondaryAction} h-14 w-16 shrink-0 flex-col gap-0.5 rounded-2xl text-[0.6875rem]`}
                  >
                    <Truck size={18} aria-hidden="true" />
                    Order
                  </button>
                ) : null}
                {food ? null : (
                <button
                  type="button"
                  disabled={charging}
                  title="Hold this sale or recall a held one"
                  onClick={() => setHeldOpen(true)}
                  className={`${ui.secondaryAction} h-14 w-16 shrink-0 flex-col gap-0.5 rounded-2xl text-[0.6875rem]`}
                >
                  <PauseCircle size={18} aria-hidden="true" />
                  {cart.lines.length > 0 ? "Hold" : "Recall"}
                </button>
                )}
              </div>
              ) : null}
              <button
                type="button"
                disabled={chargeBlocked}
                aria-live="polite"
                onClick={() => void (food ? payTable() : charge())}
                className={`${ui.primaryAction} rounded-2xl`}
              >
                {charging ? (
                  <span className="truncate">Recording sale…</span>
                ) : (
                  <span className="inline-flex max-w-full items-center justify-center gap-2">
                    <span className="shrink-0 text-sm font-semibold leading-none">
                      {payment.choice === "credit" ? "Credit" : t("Pay {amount}", { amount: "" }).trim()}
                    </span>
                    <CurrencyAmount cents={dueCents} currency={currency} size="pay" />
                    <ChevronRight size={22} aria-hidden="true" className="shrink-0 opacity-90 rtl:rotate-180" />
                  </span>
                )}
              </button>
              </div>
            }
          />
        }
      >
        <div className="flex h-full min-h-0 min-w-0 flex-col">
          <div className="shrink-0 space-y-1.5">
          {cart.mode === "WHOLESALE" ? (
            <p className="rounded-xl border border-primary-500/20 bg-primary-500/10 px-4 py-3 text-sm text-zinc-700 dark:text-zinc-200">
              Wholesale pricing at <span className="font-semibold text-zinc-950 dark:text-white">{PRICE_TIER_LABELS[tier]}</span>
              {cart.customer ? ` for ${cart.customer.company_name ?? cart.customer.name}` : ""}. Volume breaks apply
              automatically as quantities grow.
            </p>
          ) : null}

          {food ? (
            <OrderModeBar
              mode={orderMode}
              session={tableSession}
              areas={floorAreas}
              storeId={store.id}
              pendingCount={cart.lines.length}
              cashier={session}
              onCustomer={(customer) => dispatch({ type: "attach_customer", customer })}
              onCancelOrder={() => setCancelOpen(true)}
              onMode={setOrderMode}
              onSeat={(tableNumber, guestCount, tableId, orderId) => {
                void (async () => {
                  const previous = sessionRef.current;
                  const converting = previous !== null && previous.order_mode !== "dine_in";
                  if (converting) {
                    if (sentToKitchen(previous)) {
                      setNotice("This order is already in the kitchen. It cannot change type.");
                      return;
                    }
                    if (orderId && orderId !== previous.server_order_id) {
                      setNotice("That table already has an order. Choose a free table.");
                      return;
                    }
                    const opened = mirrorCart(
                      openSession({
                        storeId: store.id,
                        mode: "dine_in",
                        tableNumber,
                        guestCount,
                        guestName: previous.guest_name,
                        address: previous.address,
                        phone: previous.phone,
                        tableId,
                        userId: session.user.id,
                        existing: previous,
                      }),
                      cartRef.current.lines,
                    );
                    try {
                      await commitService(opened, tableId);
                      setNotice(`${tableNumber} is seated. This order is now dine-in.`);
                    } catch (caught) {
                      const restored = await persistTicket(previous);
                      sessionRef.current = restored;
                      setTableSession(restored);
                      setOrderMode(previous.order_mode);
                      setNotice(caught instanceof Error ? caught.message : "Could not change the order type.");
                    }
                    return;
                  }
                  if (previous && previous.table_number !== tableNumber) {
                    const mirrored = mirrorCart(previous, cartRef.current.lines);
                    sessionRef.current = mirrored;
                    await persistTicket(mirrored);
                  }
                  const rows = await listSessions(store.id);
                  const existing =
                    rows.find((row) => row.order_mode === "dine_in" && row.table_number === tableNumber && row.status !== "CLOSED") ?? null;
                  let order: Order | null = null;
                  const knownId = orderId ?? existing?.server_order_id ?? null;
                  try {
                    if (knownId) order = await ordersApi.get(knownId);
                    else {
                      const open = await ordersApi.list(store.id);
                      order = open.find((row) => row.table_id === tableId && row.status === "OPEN") ?? null;
                    }
                  } catch {
                    order = null;
                  }
                  const opened = openSession({
                    storeId: store.id,
                    mode: "dine_in",
                    tableNumber,
                    guestCount: order?.covers || guestCount,
                    tableId,
                    userId: session.user.id,
                    existing,
                  });
                  const unpaid = order ? unpaidItems(order) : [];
                  const sent: SessionItem[] = unpaid.map((item) => ({
                    id: item.id,
                    session_id: opened.id,
                    product_id: item.product_id,
                    product_name: item.product_name,
                    quantity: item.quantity,
                    unit_price_cents: item.unit_price_cents,
                    modifiers_json: JSON.stringify(item.modifiers ?? []),
                    kitchen_status: "SENT_TO_KDS",
                    skip_recipe: item.skip_recipe === true,
                    price_option_json: portionJson(item),
                  }));
                  const pending = (existing?.items ?? []).filter(
                    (item) => item.kitchen_status === "PENDING" && !sent.some((row) => row.id === item.id),
                  );
                  const nextSession: TableSession = {
                    ...opened,
                    server_order_id: order?.id ?? opened.server_order_id,
                    server_revision: order?.revision ?? opened.server_revision,
                    items: [...sent, ...pending],
                  };
                  const saved = await persistTicket(nextSession);
                  sessionRef.current = saved;
                  setTableSession(saved);
                  tableIdRef.current = tableId;
                  const ordered = unpaid.map((item) => {
                    const product = dishProduct(item, catalog.products, store.id, currency);
                    return {
                    product,
                    quantity: item.quantity,
                    modifiers: item.modifiers ?? [],
                    components: item.components ?? [],
                    orderItemId: item.id,
                    instruction: item.note ?? undefined,
                    skipRecipe: item.skip_recipe === true || product.sell_without_recipe === true,
                    unitPriceCents: item.unit_price_cents,
                    ...portionOf(item),
                    };
                  });
                  const loaded =
                    ordered.length > 0 ? applyCart(emptyCart, { type: "load_order", lines: ordered }) : applyCart(emptyCart, { type: "clear" });
                  const state = withPending(loaded.error ? emptyCart : loaded.state, pending, catalog.products, store.id, currency);
                  cartRef.current = state;
                  setCart(state);
                  if (order && unpaid.length > 0) {
                    const intent: SettlementIntent = {
                      order,
                      itemIds: unpaid.map((item) => item.id),
                      label: tableNumber,
                    };
                    settlementRef.current = intent;
                    setSettlement(intent);
                    settlementLoaded.current = true;
                    setNotice(`${tableNumber} · ${state.lines.length} item${state.lines.length === 1 ? "" : "s"} on this order.`);
                  } else if (state.lines.length > 0) {
                    settlementRef.current = null;
                    setSettlement(null);
                    setNotice(`${tableNumber} · ${state.lines.length} item${state.lines.length === 1 ? "" : "s"} waiting to send.`);
                  } else {
                    settlementRef.current = null;
                    setSettlement(null);
                    setNotice(
                      kitchenOn
                        ? `${tableNumber} is seated. Add dishes, then send a round or pay.`
                        : `${tableNumber} is seated. Add dishes, then pay.`,
                    );
                  }
                })();
              }}
              onTicket={(details: TicketDetails) => {
                const previous = sessionRef.current;
                if (previous && previous.order_mode !== orderMode && sentToKitchen(previous)) {
                  setNotice("This order is already in the kitchen. It cannot change type.");
                  return;
                }
                const opened = openSession({
                  storeId: store.id,
                  mode: orderMode,
                  tableNumber: orderMode === "dine_in" ? previous?.table_number || "Table" : details.tag,
                  guestCount: 1,
                  guestName: details.guestName,
                  address: packAddress(details),
                  phone: details.phone,
                  existing: previous,
                  id: details.sessionId,
                });
                void commitService(opened, null)
                  .then(() => {
                    setNotice(orderMode === "takeaway" ? "Takeaway ticket is open. Add dishes below." : "Delivery ticket is open. Add dishes below.");
                  })
                  .catch((caught) => {
                    if (previous) {
                      void persistTicket(previous).then((restored) => {
                        sessionRef.current = restored;
                        setTableSession(restored);
                        setOrderMode(previous.order_mode);
                      });
                    }
                    setNotice(caught instanceof Error ? caught.message : "Could not change the order type.");
                  });
              }}
            />
          ) : null}
          </div>

          <div className="custom-scrollbar min-h-0 flex-1 space-y-1.5 overflow-y-auto px-3 py-1.5">
          <div>
            <div className="flex items-center gap-1.5">
              <div className="min-w-0 flex-1">
                <SearchInput
                  id="product-search"
                  label={searchLabel(capabilities.profile)}
                  inputRef={searchRef}
                  value={query}
                  placeholder={searchPlaceholder(capabilities.profile)}
                  onChange={setQuery}
                  onSubmit={(value) => void submitSearch(value)}
                  onShortcut={closeCart}
                  shortcut={food ? null : "F2"}
                  size="touch"
                />
              </div>
              <button
                type="button"
                aria-label={t("Scan barcode")}
                title={t("Scan barcode")}
                disabled={charging}
                onClick={() => {
                  closeCart();
                  searchRef.current?.focus();
                  searchRef.current?.select();
                }}
                className="box-border inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-600 transition-colors hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/70 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                data-barcode-scan="button"
              >
                <ScanLine size={18} aria-hidden="true" />
              </button>
              <CatalogueViewToggle value={catalogueView} onChange={chooseCatalogueView} />
            </div>
            {notice ? (
              <p className="mt-2.5 text-sm text-zinc-600 dark:text-zinc-400" role="status">
                {notice}
              </p>
            ) : null}
          </div>

          {(() => {
            const departmentKeys = capabilities.profile === "grocery" ? capabilities.modules.department_keys.keys : [];
            const preferred = departmentKeys.length
              ? departmentKeys.map((key) => ({ value: key.label, label: key.label }))
              : categoryChips(capabilities.profile);
            const extra = categories
              .filter((name) => !preferred.some((chip) => chip.value === name))
              .map((name) => ({ value: name, label: name }));
            const chips = preferred.length > 0 ? [{ value: "", label: food ? "All dishes" : "All products" }, ...preferred, ...extra] : categories.length > 0 ? [{ value: "", label: "All products" }, ...extra] : [];
            if (chips.length === 0) return null;
            return (
              <CategoryScroller
                chips={chips.map((chip) => ({ value: chip.value === "" ? null : chip.value, label: chip.label }))}
                selected={category}
                onSelect={setCategory}
              />
            );
          })()}

          {!catalogLoaded && catalog.products.length === 0 ? <CatalogSkeleton density={density} view={catalogueView} menu={food} /> : null}
          {catalogLoaded && visibleHits.length === 0 && !searching ? (
            <div className="rounded-2xl border border-dashed border-zinc-300 px-4 py-5 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
              <p>
                {catalog.message
                  ? catalog.message
                  : debouncedQuery.trim() !== ""
                    ? noMatchesMessage(debouncedQuery.trim())
                    : category
                      ? `No products in ${category} at this register.`
                      : "No products available for this store."}
              </p>
              {catalog.message ? (
                <button
                  type="button"
                  className="mt-4 inline-flex h-10 items-center rounded-full bg-primary-500 px-4 text-sm font-semibold text-white"
                  onClick={() => void reloadCatalog()}
                >
                  Retry
                </button>
              ) : null}
            </div>
          ) : null}
          <ul className={catalogueLayoutClass(catalogueView, { menu: food })} data-catalogue-view={catalogueView}>
            {gridEntries.slice(0, GRID_LIMIT).map((entry) => {
              if (entry.kind === "model") {
                const openModel = () =>
                  setPicker({
                    group: { ...entry.group, variants: entry.group.variants.map((variant) => stamp(variant)) },
                  });
                const infoModel = () => {
                  const first = entry.group.variants[0];
                  if (!first) return;
                  setDetails({ product: first, variants: entry.group.variants, title: entry.group.name, perVariant: true });
                };
                if (catalogueView === "list") {
                  return (
                    <ModelListRow
                      key={`model-${entry.group.modelId}`}
                      group={entry.group}
                      currency={currency}
                      disabled={charging}
                      onOpen={openModel}
                      onInfo={infoModel}
                    />
                  );
                }
                return (
                  <ModelCard
                    key={`model-${entry.group.modelId}`}
                    group={entry.group}
                    currency={currency}
                    disabled={charging}
                    onOpen={openModel}
                    onInfo={infoModel}
                  />
                );
              }
              const raw = stamp(entry.hit.product);
              const product = {
                ...raw,
                price_options: raw.price_options ?? menu.price_options?.[raw.id],
              };
              const hit = { ...entry.hit, product };
              const preview = food ? null : tierPreview(product, tier);
              const from = food ? fromPriceCents(product.price_options ?? menu.price_options?.[product.id]) : null;
              const amount = preview ? preview.base : (from ?? product.price_cents);
              const openInfo = () => {
                const variants = product.product_model_id
                  ? catalog.products.filter((item) => item.product_model_id === product.product_model_id && item.is_active !== false)
                  : [];
                setDetails({ product, variants });
              };
              if (catalogueView === "list") {
                return (
                  <ProductListRow
                    key={product.id}
                    hit={hit}
                    currency={currency}
                    amount={amount}
                    pricedFrom={from != null}
                    menu={food}
                    disabled={charging}
                    onSelect={() => select(product, true)}
                    onInfo={openInfo}
                    onCheckBranches={food ? undefined : () => setBranchCheck({ product })}
                  />
                );
              }
              return (
                <ProductCard
                  key={product.id}
                  hit={hit}
                  preview={preview}
                  currency={currency}
                  disabled={charging}
                  menuItem={food}
                  hasModifiers={groupsFor(menu, product.id).length > 0 || combosFor(menu, product.id).length > 0}
                  onSelect={(selected) => select(selected, true)}
                  onInfo={openInfo}
                  onCheckBranches={(selected) => setBranchCheck({ product: selected })}
                />
              );
            })}
          </ul>
          {gridEntries.length > GRID_LIMIT ? (
            <p className="mt-3 text-center text-sm text-zinc-500 dark:text-zinc-400">
              Showing the first {GRID_LIMIT} of {gridEntries.length.toLocaleString()}. Scan, search or pick a category to
              find the rest.
            </p>
          ) : null}
          </div>
        </div>
      </PageFrame>

      {picker ? (
        <VariantPickerModal
          group={picker.group}
          currency={currency}
          title={picker.title}
          onClose={() => setPicker(null)}
          onPick={(product) => {
            setPicker(null);
            select(product, true);
          }}
        />
      ) : null}
      {priceFor ? (
        <PriceOptionModal
          product={priceFor}
          options={
            Array.isArray(priceFor.price_options)
              ? priceFor.price_options
              : Array.isArray(menu.price_options?.[priceFor.id])
                ? menu.price_options[priceFor.id]!
                : []
          }
          groups={groupsFor(menu, priceFor.id)}
          currency={currency}
          hasRecipe={Boolean(priceFor.has_recipe)}
          canSkipRecipe={session.user.permissions.includes(Permission.PosSkipRecipe)}
          chooseIngredients={!menuItems}
          initial={priceEdit}
          onClose={() => {
            setPriceFor(null);
            setPriceEdit(null);
          }}
          onConfirm={(option, modifiers, quantity, instruction, skipRecipe) => {
            const priceOption = option ? { id: option.id, name: option.name, price_cents: option.price_cents } : undefined;
            const ingredientSkip = menuItems
              ? Boolean(priceEdit ? priceEdit.skipRecipe : priceFor.sell_without_recipe)
              : skipRecipe;
            const saved = priceEdit
              ? dispatch({
                  type: "set_customization",
                  lineId: priceEdit.lineId,
                  modifiers,
                  quantity,
                  instruction,
                  priceOption,
                  skipRecipe: ingredientSkip,
                })
              : dispatch({
                  type: "add_product",
                  product: priceFor,
                  modifiers,
                  quantity,
                  instruction,
                  ...(priceOption ? { priceOption } : {}),
                  ...(ingredientSkip ? { skipRecipe: true } : {}),
                });
            if (saved) {
              setPriceFor(null);
              setPriceEdit(null);
            }
          }}
        />
      ) : null}
      {modifierFor ? (
        <ModifierPickerModal
          product={modifierFor}
          groups={groupsFor(menu, modifierFor.id)}
          currency={currency}
          initial={modifierEdit}
          onClose={() => {
            setModifierFor(null);
            setModifierEdit(null);
          }}
          onConfirm={(modifiers, quantity, instruction) => {
            const saved = modifierEdit
              ? dispatch({ type: "set_customization", lineId: modifierEdit.lineId, modifiers, quantity, instruction })
              : dispatch({
                  type: "add_product",
                  product: modifierFor,
                  modifiers,
                  quantity,
                  instruction,
                  ...(menuItems && modifierFor.sell_without_recipe === true ? { skipRecipe: true } : {}),
                });
            if (saved) {
              setModifierFor(null);
              setModifierEdit(null);
            }
          }}
        />
      ) : null}
      {comboFor ? (
        <ComboBuilderModal
          product={comboFor}
          slots={combosFor(menu, comboFor.id)}
          currency={currency}
          onClose={() => setComboFor(null)}
          onConfirm={(components, quantity) => {
            if (
              dispatch({
                type: "add_product",
                product: comboFor,
                components,
                quantity,
                ...(menuItems && comboFor.sell_without_recipe === true ? { skipRecipe: true } : {}),
              })
            )
              setComboFor(null);
          }}
        />
      ) : null}
      {weighFor ? (
        <WeighModal
          product={weighFor}
          currency={currency}
          onClose={() => setWeighFor(null)}
          onConfirm={(grams) => {
            if (dispatch({ type: "add_weighed", product: weighFor, grams })) setWeighFor(null);
          }}
        />
      ) : null}
      {quantityFor ? (
        <QuantityModal
          product={quantityFor}
          currency={currency}
          options={quantityFor.price_options ?? menu.price_options?.[quantityFor.id] ?? []}
          initialQuantity={quantityEdit?.quantity}
          initialOptionId={quantityEdit?.optionId || null}
          editing={quantityEdit !== null}
          onClose={() => {
            setQuantityFor(null);
            setQuantityEdit(null);
          }}
          onConfirm={(quantity, option) => {
            const priceOption = option ? { id: option.id, name: option.name, price_cents: option.price_cents } : undefined;
            const ingredientSkip = menuItems
              ? Boolean(quantityEdit ? quantityEdit.skipRecipe : quantityFor.sell_without_recipe)
              : Boolean(quantityEdit?.skipRecipe);
            if (quantityEdit) {
              return dispatch({
                type: "set_customization",
                lineId: quantityEdit.lineId,
                modifiers: quantityEdit.choices,
                quantity,
                instruction: quantityEdit.instruction,
                priceOption,
                skipRecipe: ingredientSkip,
              });
            }
            return dispatch({
              type: "add_product",
              product: quantityFor,
              quantity,
              ...(priceOption ? { priceOption } : {}),
              ...(ingredientSkip ? { skipRecipe: true } : {}),
            });
          }}
        />
      ) : null}
      {openPriceFor ? (
        <OpenPriceModal
          product={openPriceFor}
          currency={currency}
          allowed={session.user.permissions.includes(Permission.PosOpenPrice)}
          onClose={() => setOpenPriceFor(null)}
          onConfirm={(description, unitPriceCents, quantity) => {
            if (dispatch({ type: "add_open_price", product: openPriceFor, unitPriceCents, description, quantity })) setOpenPriceFor(null);
          }}
        />
      ) : null}
      {pendingSerial ? (
        <SerialPickerModal
          session={session}
          product={pendingSerial}
          inCart={cart.lines.map((line) => line.serialValue).filter((value): value is string => value !== null)}
          onClose={() => setPendingSerial(null)}
          onConfirm={(value, kind) => {
            dispatch({ type: "add_serials", product: pendingSerial, serials: [{ value, kind }] });
            setPendingSerial(null);
          }}
        />
      ) : null}
      {bulkFor ? (
        <BulkImeiModal
          product={bulkFor}
          inCart={cart.lines.map((line) => line.serialValue).filter((value): value is string => value !== null)}
          initialQuantity={Math.max(1, bulkFor.prices?.find((row) => row.price_tier === tier)?.min_order_quantity ?? 10)}
          onClose={() => setBulkFor(null)}
          onConfirm={(serials) => {
            if (dispatch({ type: "add_serials", product: bulkFor, serials })) setBulkFor(null);
          }}
        />
      ) : null}
      {discountFor ? (
        <DiscountModal
          session={session}
          lines={discountFor.lines}
          title={discountFor.title}
          currency={currency}
          onClose={() => setDiscountFor(null)}
          onApplied={(discounts) => {
            dispatch({ type: "set_discounts", discounts });
            setDiscountFor(null);
          }}
        />
      ) : null}
      {rentChoice ? (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 p-4 sm:items-center">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 dark:bg-zinc-900">
            <h2 className="text-lg font-semibold">{rentChoice.name}</h2>
            <p className="mt-1 text-sm text-zinc-500">Sell it, or rent it for a period. A rental is confirmed on the server.</p>
            <div className="mt-4 flex gap-2">
              {rentOnly.has(rentChoice.id) ? null : (
                <button
                  type="button"
                  className={`${ui.secondaryAction} h-11 flex-1`}
                  onClick={() => {
                    const product = rentChoice;
                    setRentChoice(null);
                    select(product, true, true);
                  }}
                >
                  Sell
                </button>
              )}
              <button
                type="button"
                className={`${ui.primaryAction} h-11 flex-1`}
                onClick={() => {
                  setRentFor(rentChoice);
                  setRentChoice(null);
                }}
              >
                Rent
              </button>
            </div>
            <button type="button" className={`${ui.ghostAction} mt-3`} onClick={() => setRentChoice(null)}>Close</button>
          </div>
        </div>
      ) : null}
      {rentFor ? (
        <RentModal
          product={rentFor}
          storeId={activeStore().id}
          onClose={() => setRentFor(null)}
          onBooked={(reference) => {
            setRentFor(null);
            setNotice(`Rental ${reference} confirmed. The deposit is not a sale.`);
          }}
        />
      ) : null}
      {giftCardOpen ? (
        <GiftCardSellModal
          currency={currency}
          storeId={activeStore().id}
          onClose={() => setGiftCardOpen(false)}
          onAdd={(product, amountCents, code) => {
            dispatch({ type: "add_gift_card", product, amountCents, code });
            setGiftCardOpen(false);
          }}
        />
      ) : null}
      {ageLines ? (
        <ManagerApprovalModal
          reasons={ageLines.map((line) => `${line.product.name} requires age ${line.product.minimum_age}+`)}
          subtitle="Confirm the customer is old enough, or ask a manager to override with a reason. No identity document is stored."
          verify={(username, pin) => verifyManager(session, username, pin, Permission.PosPriceOverride)}
          approveLabel="Manager override"
          onClose={() => setAgeLines(null)}
          onApproved={(approver, note) => {
            dispatch({
              type: "confirm_age",
              lineIds: ageLines.map((line) => line.lineId),
              check: { confirmed: true, overrideById: approver.id, reason: note.trim() },
            });
            setAgeLines(null);
            void charge();
          }}
        >
          <button
            type="button"
            className="h-12 w-full rounded-2xl bg-primary-500 text-sm font-semibold text-white"
            onClick={() => {
              dispatch({
                type: "confirm_age",
                lineIds: ageLines.map((line) => line.lineId),
                check: { confirmed: true },
              });
              setAgeLines(null);
              void charge();
            }}
          >
            Customer is old enough
          </button>
        </ManagerApprovalModal>
      ) : null}
      {overrideRow ? (
        <PriceOverrideModal
          session={session}
          row={overrideRow}
          currency={currency}
          onClose={() => setOverrideRow(null)}
          onApproved={(override) => {
            dispatch({ type: "override_price", lineIds: overrideRow.lines.map((line) => line.lineId), override });
            setOverrideRow(null);
          }}
        />
      ) : null}
      {floorRow ? (
        <ManagerApprovalModal
          reasons={[
            `${floorRow.product.name} at ${formatMoney(floorRow.lines[0]?.unitPriceCents ?? 0, currency)} is below the ${formatMoney(
              floors.get(floorRow.product.id)?.floor_cents ?? 0,
              currency,
            )} margin floor`,
          ]}
          subtitle="A manager allowed to sell below the margin floor must enter their PIN."
          verify={(username, pin) => verifyManager(session, username, pin, Permission.PosBelowFloorOverride)}
          remote={{
            kind: "BELOW_FLOOR",
            requestedById: session.user.id,
            title: `Below margin floor: ${floorRow.product.name}`,
            amountCents: floorRow.lines[0]?.unitPriceCents ?? 0,
          }}
          onClose={() => setFloorRow(null)}
          onApproved={(approver, note) => {
            dispatch({
              type: "approve_floor",
              lineIds: floorRow.lines.map((line) => line.lineId),
              override: {
                approvedById: approver.id,
                approverName: approver.full_name,
                note,
                unitPriceCents: floorRow.lines[0]?.unitPriceCents ?? 0,
              },
            });
            setFloorRow(null);
          }}
        />
      ) : null}
      {creditPicker ? (
        <CreditCustomerModal
          session={session}
          onClose={() => setCreditPicker(false)}
          onSelect={(customer) => {
            dispatch({ type: "attach_customer", customer });
            setPayment((current) => ({ ...current, choice: "credit" }));
            setCreditPicker(false);
          }}
        />
      ) : null}
      {askCredit && cart.customer ? (
        <ManagerApprovalModal
          reasons={[
            ...(plan.holdReason ? [`${cart.customer.company_name ?? cart.customer.name} is on credit hold: ${plan.holdReason}`] : []),
            ...(plan.overLimitCents > 0
              ? [
                  `${cart.customer.company_name ?? cart.customer.name} goes ${formatMoney(plan.overLimitCents, currency)} over a ${formatMoney(cart.customer.credit_limit_cents, currency)} limit`,
                ]
              : []),
          ]}
          subtitle="A manager who manages customer accounts must enter their PIN."
          verify={(username, pin) => verifyManager(session, username, pin, Permission.CustomersManage)}
          remote={{
            kind: "CREDIT_LIMIT",
            requestedById: session.user.id,
            title: `Credit sale for ${cart.customer.company_name ?? cart.customer.name}`,
            amountCents: totals.total,
          }}
          onClose={() => setAskCredit(false)}
          onApproved={(approver, note) => {
            setCreditApproval({ approvedById: approver.id, approverName: approver.full_name, note });
            setAskCredit(false);
          }}
        />
      ) : null}
      {cancelOpen && tableSession ? (
        <CancelOrderDialog
          stage={sessionCancelStage(tableSession)}
          onClose={() => setCancelOpen(false)}
          onSubmit={(reason) => {
            setCancelOpen(false);
            if (needsCancelApproval(sessionCancelStage(tableSession))) setPendingCancel(reason);
            else submitCancellation(reason, null);
          }}
        />
      ) : null}
      {pendingCancel ? (
        <ManagerApprovalModal
          reasons={["Cancel an order that has already left the register"]}
          subtitle="A manager allowed to void sent items must approve. The customer will not see the reason."
          verify={(username, pin) => verifyManager(session, username, pin, Permission.PosVoidSentItem)}
          onClose={() => {
            setPendingCancel(null);
            setNotice("The order is still open.");
          }}
          onApproved={(approver) => {
            const reason = pendingCancel;
            setPendingCancel(null);
            submitCancellation(reason, approver.id);
          }}
        />
      ) : null}
      {quoteOpen ? (
        <QuoteModal
          totalCents={totals.total}
          pieces={totals.pieces}
          currency={currency}
          customer={cart.customer}
          onClose={() => setQuoteOpen(false)}
          onSave={async (days, layaway) => {
            const body = buildQuote(cartRef.current, session.user.id, days);
            if (layaway) {
              body.quote_kind = "LAYAWAY";
              body.deposit =
                layaway.amountCents > 0
                  ? { id: crypto.randomUUID(), amount_cents: layaway.amountCents, method: layaway.method, shift_id: activeShiftId() }
                  : null;
            }
            const quote = await submitQuote(body);
            if (layaway && layaway.method === "cash" && layaway.amountCents > 0 && activeShiftId()) {
              await recordCashMovement({
                id: crypto.randomUUID(),
                kind: "PAY_IN",
                amount_cents: layaway.amountCents,
                reason: `Layaway deposit ${quote.number}`,
                occurred_at: new Date().toISOString(),
              }).catch(() => undefined);
            }
            resetSale();
            setNotice(
              layaway
                ? `Layaway ${quote.number} saved with ${formatMoney(layaway.amountCents, currency)} deposit. Goods are held until it is paid off or expires.`
                : `Quote ${quote.number} saved. Stock is reserved until it expires or converts.`,
            );
            void reloadCatalog();
            return quote;
          }}
        />
      ) : null}
      {details ? (
        <ProductDetailsModal
          product={details.product}
          variants={details.variants}
          title={details.title}
          perVariant={details.perVariant}
          currency={currency}
          online={online}
          storeId={store.id}
          permissions={session.user.permissions}
          groups={groupsFor(menu, details.product.id)}
          combos={combosFor(menu, details.product.id)}
          onClose={() => setDetails(null)}
        />
      ) : null}
      {branchCheck ? (
        <BranchCheckModal
          product={branchCheck.product}
          products={catalog.products}
          onClose={() => setBranchCheck(null)}
        />
      ) : null}
      {heldOpen ? (
        <HeldCartsModal
          currency={currency}
          canHold={cart.lines.length > 0}
          cartEmpty={cart.lines.length === 0}
          onHold={async (label) => {
            await holdCart(cartRef.current, label, totals.total, session.user.full_name);
            resetSale();
            setNotice(`"${label}" is on hold. Recall it from Hold / Recall.`);
          }}
          onRecall={(held) => {
            batchRef.current = null;
            cartRef.current = held.payload;
            setCart(held.payload);
            setNotice(`Recalled "${held.label}". Prices and stock are checked again when you charge.`);
          }}
          onClose={() => setHeldOpen(false)}
        />
      ) : null}
      {receiptAsk ? (
        <ReceiptConfirmationModal
          key={receiptAsk.id}
          prompt={receiptAsk}
          onDismiss={() => setReceiptAsk(null)}
          onPrinted={(message) => {
            const promptId = receiptAsk.id;
            let matched = false;
            setReceiptAsk((current) => {
              if (current?.id !== promptId) return current;
              matched = true;
              return null;
            });
            if (matched) setNotice(message);
          }}
          onPrint={(slip, options) => printReceipt(slip, options)}
          onDownloadPdf={async () => {
            await openDocumentPdf("invoice", receiptAsk.saleId, receiptAsk.invoiceNumber);
          }}
        />
      ) : null}
    </>
  );
}
