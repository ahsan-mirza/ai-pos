import { useEffect } from "react";
import { env } from "../../config/env";
import { beginSync, noteSyncCounts } from "../../lib/syncActivity";
import {
  connectivityStatus,
  flushLocalExpenses,
  flushSync,
  inTauri,
  pullLocalBills,
  type SyncReport,
} from "../../lib/tauri";
import { CATALOGUE_SYNC_EVENT } from "../checkout/catalog";
import { hydrateCachedCurrency, markApiReachable, syncBusinessCurrency } from "../checkout/currency";
import { refreshQueueCounts, startQueueCountSync } from "./queueCounts";

/** Sale History reloads after a background pull writes new bills into the local archive. */
export const BILLS_SYNCED_EVENT = "pos-bills-synced";

/** Checkout reloads the catalogue when the server answers again. */
export const LINK_RESTORED_EVENT = "pos-link-restored";

/** The server refused this till's key. The register opens activation so a new key can be entered. */
export const REGISTER_REVOKED_EVENT = "pos-register-revoked";

export const SYNC_REPORT_EVENT = "pos-sync-report";

const FIRST_PROBE_MS = 5_000;
const PROBE_MS = 30_000;

export function workerIntervalMs(raw = env.syncIntervalMs): number {
  return Math.min(60_000, Math.max(30_000, raw));
}

export interface LinkSnapshot {
  known: boolean;
  up: boolean;
  message: string;
  /** The server is up and this till's key was refused. */
  revoked?: boolean;
}

const unknown: LinkSnapshot = { known: false, up: false, message: "Checking the register API.", revoked: false };
let current = unknown;
const listeners = new Set<() => void>();

const idleReport: SyncReport = {
  pending: 0,
  applied: 0,
  duplicates: 0,
  message: "Queue is empty.",
};
let lastReport = idleReport;
const reportListeners = new Set<(report: SyncReport) => void>();

let passInflight: Promise<void> | null = null;
let lastPassAt = 0;

export function linkSnapshot(): LinkSnapshot {
  return current;
}

export function subscribeLink(listener: () => void): () => void {
  listeners.add(listener);
  listener();
  return () => listeners.delete(listener);
}

function publish(next: LinkSnapshot): void {
  if (current.known === next.known && current.up === next.up && current.message === next.message && Boolean(current.revoked) === Boolean(next.revoked)) return;
  current = next;
  for (const listener of listeners) listener();
}

export function syncReportSnapshot(): SyncReport {
  return lastReport;
}

export function subscribeSyncReport(listener: (report: SyncReport) => void): () => void {
  reportListeners.add(listener);
  listener(lastReport);
  return () => reportListeners.delete(listener);
}

function publishReport(next: SyncReport): void {
  lastReport = next;
  noteSyncCounts({ pending: next.pending });
  for (const listener of reportListeners) listener(next);
  if (typeof window !== "undefined") window.dispatchEvent(new Event(SYNC_REPORT_EVENT));
}

/** A reachable server syncs immediately, then again on the normal interval. A drop does not sync. */
export function reconnectPlan(input: { wasUp: boolean; up: boolean; sinceFlushMs: number; intervalMs: number }): {
  flush: boolean;
  restored: boolean;
} {
  if (!input.up) return { flush: false, restored: false };
  const restored = !input.wasUp;
  return { flush: restored || input.sinceFlushMs >= input.intervalMs, restored };
}

async function runPass(restored: boolean, force = false): Promise<void> {
  const end = beginSync();
  try {
    await syncBusinessCurrency().catch(() => undefined);
    const report = await flushSync(force).catch(() => null);
    if (report) publishReport(report);
    if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(CATALOGUE_SYNC_EVENT));
    await pullLocalBills().catch(() => 0);
    if (typeof window !== "undefined") window.dispatchEvent(new Event(BILLS_SYNCED_EVENT));
    await flushLocalExpenses().catch(() => undefined);
    await refreshQueueCounts();
    lastPassAt = Date.now();
    if (restored && typeof window !== "undefined") window.dispatchEvent(new Event(LINK_RESTORED_EVENT));
  } finally {
    end();
  }
}

/** One background pass. Later callers join the in-flight promise. */
export function requestRegisterSync(options?: { restored?: boolean; force?: boolean }): Promise<void> {
  if (passInflight) {
    if (!options?.force) return passInflight;
    return passInflight.then(() => requestRegisterSync(options));
  }
  const intervalMs = workerIntervalMs();
  if (!options?.force && !options?.restored && lastPassAt > 0 && Date.now() - lastPassAt < intervalMs) {
    return Promise.resolve();
  }
  passInflight = runPass(options?.restored === true, options?.force === true).finally(() => {
    passInflight = null;
  });
  return passInflight;
}

export function useAutoReconnect(): void {
  useEffect(() => {
    if (!inTauri()) {
      void hydrateCachedCurrency();
      return;
    }
    let stopped = false;
    let wasUp = false;
    let lastFlush = 0;
    let announcedRevoked = false;
    let timer = 0;
    const stopCounts = startQueueCountSync();
    void hydrateCachedCurrency();

    const tick = async () => {
      if (stopped) return;
      let up = false;
      let statusState = "";
      let message = "You're working offline. Local POS operations remain available. Pending changes will synchronize when a connection is restored.";
      try {
        const status = await connectivityStatus();
        statusState = status.state;
        up = status.state === "online";
        message = status.message;
      } catch {
        up = false;
      }
      if (stopped) return;
      if (statusState === "revoked") {
        wasUp = false;
        markApiReachable(false);
        publish({ known: true, up: false, message, revoked: true });
        if (!announcedRevoked) {
          announcedRevoked = true;
          window.dispatchEvent(new Event(REGISTER_REVOKED_EVENT));
        }
        return;
      }
      announcedRevoked = false;
      if (!up) {
        wasUp = false;
        markApiReachable(false);
        publish({ known: true, up: false, message, revoked: false });
        await refreshQueueCounts();
        return;
      }
      const intervalMs = workerIntervalMs();
      const plan = reconnectPlan({
        wasUp,
        up: true,
        sinceFlushMs: lastFlush === 0 ? intervalMs : Date.now() - lastFlush,
        intervalMs,
      });
      wasUp = true;
      publish({ known: true, up: true, message, revoked: false });
      if (!plan.flush) {
        await refreshQueueCounts();
        return;
      }
      lastFlush = Date.now();
      await requestRegisterSync({ restored: plan.restored });
    };

    const schedule = () => {
      window.clearTimeout(timer);
      const delay = current.known ? PROBE_MS : FIRST_PROBE_MS;
      timer = window.setTimeout(() => {
        void tick().finally(() => {
          if (!stopped) schedule();
        });
      }, delay);
    };

    void tick().finally(() => {
      if (!stopped) schedule();
    });
    const soon = () => void tick();
    window.addEventListener("online", soon);
    window.addEventListener("focus", soon);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      window.removeEventListener("online", soon);
      window.removeEventListener("focus", soon);
      stopCounts();
    };
  }, []);
}
