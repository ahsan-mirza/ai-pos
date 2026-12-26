import { noteSyncCounts } from "../../lib/syncActivity";
import {
  conflictCount,
  inTauri,
  listBatches,
  pendingCount,
  QUEUE_CHANGED_EVENT,
  rejectedCount,
} from "../../lib/tauri";
import { repeatedQueueNotice } from "./registerConnection";

type Listener = () => void;

let queueNotice: string | null = null;
const listeners = new Set<Listener>();
let inflight: Promise<void> | null = null;

export function queueNoticeSnapshot(): string | null {
  return queueNotice;
}

export function subscribeQueueNotice(listener: Listener): () => void {
  listeners.add(listener);
  listener();
  return () => listeners.delete(listener);
}

function publishNotice(next: string | null): void {
  if (queueNotice === next) return;
  queueNotice = next;
  for (const listener of listeners) listener();
}

/** Reads pending / rejected / conflict counts from SQLite. Never calls the server. */
export function refreshQueueCounts(): Promise<void> {
  if (!inTauri()) return Promise.resolve();
  if (inflight) return inflight;
  inflight = Promise.all([
    pendingCount().catch(() => 0),
    rejectedCount().catch(() => 0),
    conflictCount().catch(() => 0),
    listBatches("pending", 100).catch(() => []),
    listBatches("attention", 100).catch(() => []),
  ])
    .then(([pending, failed, conflicts, waiting, attention]) => {
      noteSyncCounts({ pending, failed, conflicts });
      publishNotice(repeatedQueueNotice([...waiting, ...attention]));
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

export function startQueueCountSync(): () => void {
  if (!inTauri() || typeof window === "undefined") return () => undefined;
  const onChange = () => {
    void refreshQueueCounts();
  };
  void refreshQueueCounts();
  window.addEventListener(QUEUE_CHANGED_EVENT, onChange);
  return () => window.removeEventListener(QUEUE_CHANGED_EVENT, onChange);
}
