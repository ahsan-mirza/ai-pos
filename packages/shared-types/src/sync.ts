import type { SyncEntityType, SyncOperation } from "./enums.js";

export interface SyncEvent {
  idempotency_key: string;
  entity_type: SyncEntityType;
  operation: SyncOperation;
  payload: Record<string, unknown>;
  occurred_at: string;
}

export interface SyncPushRequest {
  device_id: string;
  events: SyncEvent[];
}

export interface SyncPushResult {
  idempotency_key: string;
  status: "applied" | "duplicate";
}

export interface SyncPushResponse {
  results: SyncPushResult[];
}

/** Business Pro accepts only `^[A-Za-z0-9._:-]+$` and at most 128 characters. */
export function sanitizeIdempotencyKey(raw: string): string {
  let changed = false;
  let out = "";
  for (const ch of raw) {
    if (/[A-Za-z0-9._:-]/.test(ch)) out += ch;
    else {
      out += "-";
      changed = true;
    }
  }
  if (!out) {
    out = "sync-event";
    changed = true;
  }
  if (changed) {
    while (out.length < 8) out += "-";
  }
  if (out.length > 128) {
    let hash = 0;
    for (let index = 0; index < out.length; index += 1) {
      hash = Math.imul(hash, 16777619) + out.charCodeAt(index);
    }
    const suffix = (hash >>> 0).toString(16).padStart(8, "0").slice(-8);
    out = `${out.slice(0, 119)}-${suffix}`;
  }
  return out;
}
