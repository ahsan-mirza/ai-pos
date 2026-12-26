import { useSyncExternalStore } from "react";
import { businessApiReachable, useApiReachable } from "../checkout/currency";
import { inTauri } from "../../lib/tauri";
import { linkSnapshot, subscribeLink, type LinkSnapshot } from "./autoReconnect";
import { queueNoticeSnapshot, subscribeQueueNotice } from "./queueCounts";

export interface RegisterConnection {
  /** Same Online rule as the footer: probe up, or settings API reachable. Cached PIN unlock is not offline. */
  online: boolean;
  /** True only after the register knows the API is unreachable. */
  offline: boolean;
  /** First desktop probe has not finished. Do not show offline banners yet. */
  checking: boolean;
  /** Soft notice when the register is online but queued work has already failed more than once. */
  queueNotice: string | null;
}

export function registerConnectionState(input: {
  desktop: boolean;
  link: LinkSnapshot;
  apiReachable: boolean;
}): Omit<RegisterConnection, "queueNotice"> {
  const probeOnline = input.link.known && input.link.up;
  const online = probeOnline || input.apiReachable;
  const checking = input.desktop && !online && !input.link.known;
  return { online, checking, offline: !online && !checking };
}

/** Snapshot for sale gates that cannot wait on a React render. */
export function registerConnectionNow(desktop = inTauri()): Omit<RegisterConnection, "queueNotice"> {
  return registerConnectionState({ desktop, link: linkSnapshot(), apiReachable: businessApiReachable() });
}

/** Header and banner copy follow this: checking is not treated as offline. */
export function registerLooksOnline(state: Pick<RegisterConnection, "offline">): boolean {
  return !state.offline;
}

export function repeatedQueueNotice(rows: { status: string; attempts: number }[]): string | null {
  const stopped = rows.filter((row) =>
    row.status === "needs_attention" || row.status === "rejected" || row.status === "failed",
  ).length;
  if (stopped > 0) {
    return stopped === 1
      ? "1 queued record needs attention. Open Sync Center to see why and retry it."
      : `${stopped} queued records need attention. Open Sync Center to see why and retry them.`;
  }
  const stuck = rows.filter((row) => row.status === "pending" && row.attempts >= 2).length;
  if (stuck === 0) return null;
  return stuck === 1
    ? "1 queued record has not reached the server after several tries. It is waiting to retry."
    : `${stuck} queued records have not reached the server after several tries. They are waiting to retry.`;
}

function subscribeConnection(listener: () => void): () => void {
  return subscribeLink(listener);
}

function connectionSnapshot(): LinkSnapshot {
  return linkSnapshot();
}

export function useRegisterConnection(): RegisterConnection {
  const link = useSyncExternalStore(subscribeConnection, connectionSnapshot, connectionSnapshot);
  const apiReachable = useApiReachable();
  const desktop = inTauri();
  const state = registerConnectionState({ desktop, link, apiReachable });
  const queueNotice = useSyncExternalStore(subscribeQueueNotice, queueNoticeSnapshot, queueNoticeSnapshot);
  return { ...state, queueNotice: state.online ? queueNotice : null };
}
