import {
  SyncEntityType,
  SyncOperation,
  productSyncPayload,
  resolvePriceOptionId,
  type PaymentMethod,
  type QuoteUpsert,
  type SaleItemUpsert,
  type SaleTender,
  type SaleUpsert,
  type SyncEvent,
  rateFor,
  type TaxPolicy,
} from "@ai-pos/shared-types";
import { lineCharge, manualDiscountCents, type CartLine, type CartState } from "./cart";
import { activeStore, businessTax, customerTax } from "./currency";

/** Time-ordered id for a bill. The till mints it before any network call. */
function uuidV7(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const ms = BigInt(Date.now());
  bytes[0] = Number((ms >> 40n) & 0xffn);
  bytes[1] = Number((ms >> 32n) & 0xffn);
  bytes[2] = Number((ms >> 24n) & 0xffn);
  bytes[3] = Number((ms >> 16n) & 0xffn);
  bytes[4] = Number((ms >> 8n) & 0xffn);
  bytes[5] = Number(ms & 0xffn);
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x70;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export interface CreditApproval {
  approvedById: string;
  note: string;
}

export interface ChargeRequest {
  cart: CartState;
  paymentMethod: PaymentMethod;
  tenders: SaleTender[];
  cashierId: string;
  creditApproval: CreditApproval | null;
  /** This register's offline invoice number; null lets the API number the sale. */
  invoiceNumber?: string | null;
  shiftId?: string | null;
  /** Points spent through the loyalty tender. */
  loyaltyPoints?: number | null;
  /** The coupon the cashier entered, for coupon promotions. */
  couponCode?: string | null;
  /** Settling a restaurant tab: which order and lines, the service charge inside the total, and the tip on top. */
  restaurant?: {
    orderId: string | null;
    orderItemIds: string[];
    serviceChargeCents: number;
    serviceChargeTaxCents: number;
    tipCents: number;
  } | null;
}

function manualDiscountFields(line: CartLine): Partial<SaleItemUpsert> {
  const cents = manualDiscountCents(line);
  if (cents <= 0 || !line.discount) return {};
  return {
    manual_discount_cents: cents,
    discount_reason: line.discount.reason,
    discount_override: line.discount.approvedById
      ? { approved_by_id: line.discount.approvedById, note: line.discount.note }
      : null,
  };
}

function priceOptionField(line: CartLine): { price_option_id: string } | Record<string, never> {
  if (line.priceOption) return { price_option_id: line.priceOption.id };
  const extras =
    (line.modifiers ?? []).reduce((sum, choice) => sum + (choice.price_delta_cents ?? 0), 0) +
    (line.components ?? []).reduce((sum, choice) => sum + (choice.surcharge_cents ?? 0), 0);
  const charged = (line.listPriceCents ?? line.unitPriceCents) - extras;
  const optionId = resolvePriceOptionId(line.product.price_options, line.product.price_cents, charged);
  return optionId ? { price_option_id: optionId } : {};
}

export function saleItems(lines: CartLine[], policy: TaxPolicy = businessTax()): SaleItemUpsert[] {
  return lines.map((line) => {
    const tax = lineCharge(line, policy);
    const discount = line.promotion?.discountCents ?? 0;
    return {
      id: crypto.randomUUID(),
      product_id: line.product.id,
      quantity: line.quantity,
      unit_price_cents: line.unitPriceCents,
      tax_cents: tax.tax_cents,
      line_total_cents: tax.line_total_cents,
      tax_rate_bps: rateFor(policy, line.product.tax_category),
      serial_value: line.serialValue,
      serial_kind: line.serialKind,
      unit_type: line.unitType,
      list_price_cents: line.listPriceCents,
      price_override:
        line.override !== null ? { approved_by_id: line.override.approvedById, note: line.override.note } : null,
      description: line.description ?? (line.instruction?.trim() ? line.instruction.trim().slice(0, 160) : null),
      below_floor_override:
        line.floorOverride != null
          ? { approved_by_id: line.floorOverride.approvedById, note: line.floorOverride.note }
          : null,
      discount_cents: discount,
      promotion_id: discount > 0 ? (line.promotion?.id ?? null) : null,
      ...manualDiscountFields(line),
      ...(line.giftCardCode ? { gift_card_code: line.giftCardCode } : {}),
      ...(line.ageCheck
        ? {
            age_check: {
              confirmed: true,
              override_by_id: line.ageCheck.overrideById ?? null,
              reason: line.ageCheck.reason ?? null,
            },
          }
        : {}),
      ...(line.modifiers?.length ? { modifiers: line.modifiers } : {}),
      ...priceOptionField(line),
      ...(line.product.sell_without_recipe === true || line.skipRecipe ? { skip_recipe: true } : {}),
      ...(line.components?.length ? { components: line.components } : {}),
    };
  });
}

/** subtotal is net of VAT; total is what the customer pays. */
export function totals(items: SaleItemUpsert[]): { subtotal: number; tax: number; total: number } {
  const total = items.reduce((sum, item) => sum + item.line_total_cents, 0);
  const tax = items.reduce((sum, item) => sum + item.tax_cents, 0);
  return { subtotal: total - tax, tax, total };
}

export function buildChargeEvents(request: ChargeRequest): SyncEvent[] {
  const { cart } = request;
  const occurredAt = new Date().toISOString();
  const store = activeStore();
  const events: SyncEvent[] = [
    {
      idempotency_key: crypto.randomUUID(),
      entity_type: SyncEntityType.Store,
      operation: SyncOperation.Upsert,
      payload: { ...store },
      occurred_at: occurredAt,
    },
  ];

  // Products the register got from the API already exist there; only seed rows need creating.
  const seen = new Set<string>();
  for (const line of cart.lines) {
    if (seen.has(line.product.id) || line.product.origin === "api") continue;
    seen.add(line.product.id);
    events.push({
      idempotency_key: crypto.randomUUID(),
      entity_type: SyncEntityType.Product,
      operation: SyncOperation.Upsert,
      payload: { ...productSyncPayload(line.product), currency: store.currency },
      occurred_at: occurredAt,
    });
  }

  const items = saleItems(cart.lines, customerTax(cart.customer));
  const { subtotal, tax, total } = totals(items);
  const restaurant = request.restaurant ?? null;
  const service = restaurant?.serviceChargeCents ?? 0;
  const serviceTax = restaurant?.serviceChargeTaxCents ?? 0;
  const saleId = uuidV7();
  const sale: SaleUpsert = {
    id: saleId,
    store_id: store.id,
    cashier_id: request.cashierId,
    currency: store.currency,
    payment_method: request.paymentMethod,
    subtotal_cents: subtotal + service,
    tax_cents: tax + serviceTax,
    total_cents: total + service + serviceTax,
    ...(restaurant
      ? {
          order_id: restaurant.orderId,
          order_item_ids: restaurant.orderItemIds,
          service_charge_cents: service,
          service_charge_tax_cents: serviceTax,
          tip_cents: restaurant.tipCents,
        }
      : {}),
    client_sale_id: saleId,
    items,
    sale_type: cart.mode,
    customer_id: cart.customer?.id ?? null,
    tenders: request.tenders,
    credit_override:
      request.creditApproval !== null
        ? { approved_by_id: request.creditApproval.approvedById, note: request.creditApproval.note }
        : null,
    sold_at: occurredAt,
    invoice_number: request.invoiceNumber ?? null,
    shift_id: request.shiftId ?? null,
    loyalty_points_redeemed: request.loyaltyPoints || null,
    coupon_code: request.couponCode?.trim() || null,
    ...(cart.associate && cart.associate.id !== request.cashierId ? { sales_associate_id: cart.associate.id } : {}),
  };
  events.push({
    idempotency_key: crypto.randomUUID(),
    entity_type: SyncEntityType.Sale,
    operation: SyncOperation.Upsert,
    payload: sale as unknown as Record<string, unknown>,
    occurred_at: occurredAt,
  });
  return events;
}

export function buildQuote(cart: CartState, cashierId: string, validDays: number): QuoteUpsert {
  const store = activeStore();
  const items = saleItems(cart.lines, customerTax(cart.customer));
  const { subtotal, tax, total } = totals(items);
  return {
    id: crypto.randomUUID(),
    store_id: store.id,
    cashier_id: cashierId,
    currency: store.currency,
    sale_type: cart.mode,
    customer_id: cart.customer?.id ?? null,
    valid_days: validDays,
    subtotal_cents: subtotal,
    tax_cents: tax,
    total_cents: total,
    items,
  };
}
