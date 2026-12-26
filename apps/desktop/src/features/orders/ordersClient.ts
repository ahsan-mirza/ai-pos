import {
  sanitizeIdempotencyKey,
  SyncEntityType,
  SyncOperation,
  type DeliveryChannel,
  type Floor,
  type KitchenTicket,
  type Order,
  type OrderItemInput,
  type ServiceType,
} from "@ai-pos/shared-types";
import { env, previewHeaders } from "../../config/env";
import { enqueueBatch, inTauri } from "../../lib/tauri";

/** A refused or failed restaurant request; status 0 means the API could not be reached. */
export class OrderRequestError extends Error {
  readonly status: number;
  readonly code: string;
  readonly orderId: string | null;

  constructor(status: number, code: string, message: string, orderId: string | null = null) {
    super(message);
    this.status = status;
    this.code = code;
    this.orderId = orderId;
  }

  get offline(): boolean {
    return this.status === 0;
  }

  get stale(): boolean {
    return this.status === 409 && this.code === "stale_order";
  }
}

/** A live request through the shell's restaurant passthrough (whitelisted paths), or fetch in the browser preview. */
export async function call<T>(method: "GET" | "POST" | "PATCH" | "PUT", path: string, body?: unknown): Promise<T> {
  if (inTauri()) {
    const core = await import("@tauri-apps/api/core");
    try {
      return await core.invoke<T>("restaurant_request", { method, path, body: body ?? null });
    } catch (caught) {
      const raw = String(caught);
      try {
        const parsed = JSON.parse(raw) as { status: number; code: string; message: string; order_id?: string };
        throw new OrderRequestError(parsed.status, parsed.code, parsed.message, parsed.order_id ?? null);
      } catch (inner) {
        if (inner instanceof OrderRequestError) throw inner;
        throw new OrderRequestError(0, "offline", raw);
      }
    }
  }
  let response: Response;
  try {
    response = await fetch(`${env.apiBaseUrl}${path}`, {
      method,
      headers: { "Content-Type": "application/json", ...previewHeaders() },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new OrderRequestError(0, "offline", "The server is unreachable.");
  }
  const value = (await response.json().catch(() => null)) as {
    error?: { code?: string; message?: string; details?: { order_id?: string } };
  } | null;
  if (!response.ok) {
    throw new OrderRequestError(
      response.status,
      value?.error?.code ?? "rejected",
      value?.error?.message ?? "Request failed.",
      value?.error?.details?.order_id ?? null,
    );
  }
  return value as T;
}

export interface OpenOrderInput {
  storeId: string;
  userId: string;
  serviceType: ServiceType;
  tableId?: string | null;
  covers?: number;
  name?: string | null;
  deliveryPhone?: string | null;
  deliveryAddress?: string | null;
  displayTag?: string | null;
  items?: OrderItemInput[];
}

async function localOpenOrders(storeId: string): Promise<Order[] | null> {
  if (!inTauri()) return null;
  try {
    const core = await import("@tauri-apps/api/core");
    return await core.invoke<Order[]>("local_open_orders", { storeId });
  } catch {
    return null;
  }
}

async function localOrder(id: string): Promise<Order | null> {
  if (!inTauri()) return null;
  try {
    const core = await import("@tauri-apps/api/core");
    return await core.invoke<Order | null>("local_order", { id });
  } catch {
    return null;
  }
}

export const ordersApi = {
  list: async (storeId: string) => {
    const local = await localOpenOrders(storeId);
    if (local) return local;
    return call<Order[]>("GET", `/api/v1/orders?store_id=${storeId}&status=OPEN`);
  },
  get: async (id: string) => {
    const local = await localOrder(id);
    if (local) return local;
    return call<Order>("GET", `/api/v1/orders/${id}`);
  },
  create: (input: OpenOrderInput, id: string = crypto.randomUUID()) =>
    call<Order>("POST", "/api/v1/orders", {
      id,
      store_id: input.storeId,
      user_id: input.userId,
      service_type: input.serviceType,
      table_id: input.tableId ?? null,
      covers: input.covers ?? 0,
      name: input.name ?? null,
      ...(input.deliveryPhone ? { delivery_phone: input.deliveryPhone } : {}),
      ...(input.deliveryAddress ? { delivery_address: input.deliveryAddress } : {}),
      ...(input.displayTag ? { display_tag: input.displayTag } : {}),
      items: input.items ?? [],
    }),
  addItems: (order: Order, userId: string, items: OrderItemInput[]) =>
    call<Order>("POST", `/api/v1/orders/${order.id}/items`, { revision: order.revision, user_id: userId, items }),
  setQuantity: (order: Order, itemId: string, userId: string, quantity: number, eventId?: string) =>
    call<Order>("POST", `/api/v1/orders/${order.id}/items/${itemId}/quantity`, {
      revision: order.revision,
      user_id: userId,
      quantity,
      ...(eventId ? { event_id: eventId } : {}),
    }),
  increaseSent: (order: Order, itemId: string, userId: string, quantity: number, eventId?: string) =>
    call<Order>("POST", `/api/v1/orders/${order.id}/items/${itemId}/increase`, {
      revision: order.revision,
      user_id: userId,
      quantity,
      ...(eventId ? { event_id: eventId } : {}),
    }),
  decreaseSent: (order: Order, itemId: string, userId: string, reason: string, eventId?: string) =>
    call<Order>("POST", `/api/v1/orders/${order.id}/items/${itemId}/decrease`, {
      revision: order.revision,
      user_id: userId,
      reason,
      ...(eventId ? { event_id: eventId } : {}),
    }),
  send: (order: Order, userId: string) =>
    call<Order>("POST", `/api/v1/orders/${order.id}/send`, { revision: order.revision, user_id: userId }),
  bill: (order: Order, userId: string) =>
    call<Order>("POST", `/api/v1/orders/${order.id}/bill`, { revision: order.revision, user_id: userId }),
  update: (
    order: Order,
    userId: string,
    changes: {
      covers?: number;
      name?: string | null;
      note?: string | null;
      delivery_phone?: string | null;
      delivery_address?: string | null;
      service_type?: ServiceType;
      table_id?: string | null;
      reason?: string;
    },
  ) => call<Order>("PATCH", `/api/v1/orders/${order.id}`, { revision: order.revision, user_id: userId, ...changes }),
  handOver: (order: Order, userId: string) =>
    call<Order>("POST", `/api/v1/orders/${order.id}/hand-over`, { revision: order.revision, user_id: userId }),
  codPending: (storeId: string) => call<Order[]>("GET", `/api/v1/orders/cod-pending?store_id=${storeId}`),
  assignRider: (order: Order, userId: string, riderId: string) =>
    call<Order>("POST", `/api/v1/orders/${order.id}/delivery/assign`, { revision: order.revision, user_id: userId, rider_id: riderId }),
  startDelivery: (order: Order, userId: string) =>
    call<Order>("POST", `/api/v1/orders/${order.id}/delivery/start`, { revision: order.revision, user_id: userId }),
  markDelivered: (order: Order, userId: string, collectedCents: number | null) =>
    call<Order>("POST", `/api/v1/orders/${order.id}/delivery/delivered`, {
      revision: order.revision,
      user_id: userId,
      collected_cents: collectedCents,
    }),
  acceptCod: (
    order: Order,
    userId: string,
    shiftId: string,
    receivedCents: number,
    idempotencyKey: string,
    approvedById: string | null,
  ) =>
    call<Order>("POST", `/api/v1/orders/${order.id}/delivery/handover`, {
      revision: order.revision,
      user_id: userId,
      shift_id: shiftId,
      received_cents: receivedCents,
      idempotency_key: idempotencyKey,
      approved_by_id: approvedById,
    }),
  setDeliveryOutcome: (order: Order, userId: string, status: "FAILED" | "RETURNED", reason: string) =>
    call<Order>("POST", `/api/v1/orders/${order.id}/delivery/outcome`, {
      revision: order.revision,
      user_id: userId,
      status,
      reason,
    }),
  voidItem: (order: Order, itemId: string, userId: string, reason: string, approvedById: string | null, eventId?: string) =>
    call<Order>("POST", `/api/v1/orders/${order.id}/items/${itemId}/void`, {
      revision: order.revision,
      user_id: userId,
      reason,
      approved_by_id: approvedById,
      ...(eventId ? { event_id: eventId } : {}),
    }),
  voidOrder: (order: Order, userId: string, reason: string, approvedById: string | null) =>
    call<Order>("POST", `/api/v1/orders/${order.id}/void`, { revision: order.revision, user_id: userId, reason, approved_by_id: approvedById }),
  move: (order: Order, userId: string, tableId: string | null) =>
    call<Order>("POST", `/api/v1/orders/${order.id}/move`, { revision: order.revision, user_id: userId, table_id: tableId }),
  merge: (order: Order, into: Order, userId: string) =>
    call<Order>("POST", `/api/v1/orders/${order.id}/merge`, {
      revision: order.revision,
      user_id: userId,
      into_order_id: into.id,
      into_revision: into.revision,
    }),
  floor: async (storeId: string) => {
    const { normalizeFloor } = await import("./floorMoney");
    const paint = async (floor: Floor) => {
      const normalized = normalizeFloor(floor);
      if (!inTauri()) return normalized;
      const { listSessions, occupyAreas } = await import("../checkout/fnb/tableSessions");
      return normalizeFloor({ ...normalized, areas: occupyAreas(normalized.areas, await listSessions(storeId)) });
    };
    if (inTauri()) {
      const core = await import("@tauri-apps/api/core");
      const local = await core.invoke<Floor>("local_dining_floor");
      return paint(local);
    }
    return paint(await call<Floor>("GET", `/api/v1/dining/floor?store_id=${storeId}`));
  },
  tickets: (orderId: string) => call<KitchenTicket[]>("GET", `/api/v1/kds/orders/${orderId}/tickets`),
  saveTable: async (input: {
    localId?: string | null;
    areaId: string;
    label: string;
    seats: number;
    shape: string;
    x: number;
    y: number;
    w: number;
    h: number;
    isActive: boolean;
    revision?: number | null;
  }) => {
    if (!inTauri()) {
      const body = {
        area_id: input.areaId,
        label: input.label,
        seats: input.seats,
        shape: input.shape,
        x: input.x,
        y: input.y,
        w: input.w,
        h: input.h,
        is_active: input.isActive,
        revision: input.revision ?? undefined,
      };
      if (input.localId) return call<Floor>("PUT", `/api/v1/dining/tables/${input.localId}`, body);
      return call<Floor>("POST", "/api/v1/dining/tables", body);
    }
    const core = await import("@tauri-apps/api/core");
    const saved = await core.invoke<{ floor: Floor }>("local_floor_save_table", {
      input: {
        local_id: input.localId,
        area_id: input.areaId,
        label: input.label,
        seats: input.seats,
        shape: input.shape,
        x: input.x,
        y: input.y,
        w: input.w,
        h: input.h,
        is_active: input.isActive,
      },
    });
    return saved.floor;
  },
  deleteTable: async (tableId: string) => {
    if (!inTauri()) {
      const response = await fetch(`${env.apiBaseUrl}/api/v1/dining/tables/${tableId}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json", ...previewHeaders() },
      });
      if (!response.ok) throw new OrderRequestError(response.status, "rejected", "The table could not be deleted.");
      return null;
    }
    const core = await import("@tauri-apps/api/core");
    return core.invoke<Floor>("local_floor_delete_table", { tableId });
  },
};

export const channelsApi = {
  list: () => call<DeliveryChannel[]>("GET", "/api/v1/channels"),
  keyIn: (channelId: string, externalRef: string, userId: string, customerName: string | null) =>
    call<Order>("POST", "/api/v1/channels/manual-orders", {
      channel_id: channelId,
      external_ref: externalRef,
      customer_name: customerName,
      user_id: userId,
    }),
  accept: (order: Order, userId: string, prepMinutes: number) =>
    call<Order>("POST", `/api/v1/channels/orders/${order.id}/accept`, { revision: order.revision, user_id: userId, prep_minutes: prepMinutes }),
  reject: (order: Order, userId: string, reason: string) =>
    call<Order>("POST", `/api/v1/channels/orders/${order.id}/reject`, { revision: order.revision, user_id: userId, reason }),
};

/**
 * Offline: the order (or the lines added to it) is queued as an `open_order` sync event and reaches the server
 * with the next sync, where lines merge by id. Lines sent here are marked sent so the kitchen fires them on arrival.
 */
export async function queueOfflineOrder(
  input: OpenOrderInput & { id: string; openedAt?: string; note?: string | null },
  send: boolean,
): Promise<void> {
  const now = new Date().toISOString();
  const payload = {
    id: input.id,
    store_id: input.storeId,
    service_type: input.serviceType,
    table_id: input.tableId ?? null,
    covers: input.covers ?? 0,
    name: input.name ?? null,
    note: input.note ?? null,
    ...(input.deliveryPhone ? { delivery_phone: input.deliveryPhone } : {}),
    ...(input.deliveryAddress ? { delivery_address: input.deliveryAddress } : {}),
    ...(input.displayTag ? { display_tag: input.displayTag } : {}),
    opened_by_id: input.userId,
    opened_at: input.openedAt ?? now,
    items: (input.items ?? []).map((item) => ({ ...item, sent_at: send ? now : null })),
  };
  const itemKey = (input.items ?? []).map((item) => item.id).sort().join("-") || "seat";
  try {
  await enqueueBatch(crypto.randomUUID(), [
    {
      idempotency_key: sanitizeIdempotencyKey(`open_order-${input.id}-${itemKey}`),
      entity_type: SyncEntityType.OpenOrder,
      operation: SyncOperation.Upsert,
      payload,
      occurred_at: now,
    },
  ]);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!/unique|constraint/i.test(message)) throw error;
  }
}

/** Queue a cancellation made while the register is offline. The server voids those lines on the next sync. */
export async function queueOrderVoid(input: {
  id: string;
  storeId: string;
  userId: string;
  serviceType: ServiceType;
  openedAt: string;
  reason: string;
  items: { id: string; product_id: string; quantity: number; unit_price_cents: number; sent: boolean }[];
}): Promise<void> {
  const now = new Date().toISOString();
  await enqueueBatch(crypto.randomUUID(), [
    {
      idempotency_key: sanitizeIdempotencyKey(`open_order-void-${input.id}-${crypto.randomUUID()}`),
      entity_type: SyncEntityType.OpenOrder,
      operation: SyncOperation.Upsert,
      payload: {
        id: input.id,
        store_id: input.storeId,
        service_type: input.serviceType,
        opened_by_id: input.userId,
        opened_at: input.openedAt,
        items: input.items.map((item) => ({
          id: item.id,
          product_id: item.product_id,
          quantity: item.quantity,
          unit_price_cents: item.unit_price_cents,
          sent_at: item.sent ? now : null,
          voided_at: now,
          void_reason: input.reason,
        })),
      },
      occurred_at: now,
    },
  ]);
}
