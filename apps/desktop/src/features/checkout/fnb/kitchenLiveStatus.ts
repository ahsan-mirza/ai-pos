import type { KitchenStatus as SessionKitchenStatus } from "./tableSessions";

/** Maps authoritative POS `ORDER_STATUS_CHANGED.kitchen_status` onto the local ticket badge. */
export function sessionKitchenFromLive(status: string | undefined | null): SessionKitchenStatus | null {
  if (status === "new") return "SENT_TO_KDS";
  if (status === "preparing") return "PREPARING";
  if (status === "ready") return "READY";
  if (status === "bumped") return "SERVED";
  return null;
}
