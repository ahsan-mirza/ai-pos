import type { KitchenBoard, KitchenStation, KitchenTicket, TicketStatus } from "@ai-pos/shared-types";
import { call } from "../orders/ordersClient";

/** Canonical kitchen REST surface used by the register-embedded KDS board. */
export const kdsApi = {
  stations: (storeId: string) => call<KitchenStation[]>("GET", `/api/v1/kds/stations?store_id=${storeId}`),
  board: (stationId: string, since?: string | null) => {
    const query = since ? `?since=${encodeURIComponent(since)}` : "";
    return call<KitchenBoard>("GET", `/api/v1/kds/stations/${stationId}/tickets${query}`);
  },
  setStatus: (ticketId: string, status: TicketStatus | "START") =>
    call<KitchenTicket>("POST", `/api/v1/kds/tickets/${ticketId}/status`, { status }),
  markItemReady: (ticketId: string, itemId: string) =>
    call<KitchenTicket>("POST", `/api/v1/kds/tickets/${ticketId}/items/${itemId}/ready`),
  recall: (ticketId: string) => call<KitchenTicket>("POST", `/api/v1/kds/tickets/${ticketId}/recall`),
};
