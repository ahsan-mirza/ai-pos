import { inTauri } from "./tauri";

/** Quiet copy when a signed-in till would otherwise print the API's device-key sentence. */
export const LOCAL_COPY_NOTICE = "Using this register’s copy.";

const SIGNED_IN = /requires a signed-in user/i;

function retailFields(error: unknown): { message: string; status: number; code: string } | null {
  if (!error || typeof error !== "object") return null;
  const row = error as { message?: unknown; status?: unknown; code?: unknown };
  if (typeof row.message !== "string") return null;
  return {
    message: row.message,
    status: typeof row.status === "number" ? row.status : 0,
    code: typeof row.code === "string" ? row.code : "",
  };
}

export function isSignedInRequired(error: unknown): boolean {
  const row = retailFields(error);
  const message = row?.message ?? (error instanceof Error ? error.message : typeof error === "string" ? error : "");
  if (SIGNED_IN.test(message) || message === LOCAL_COPY_NOTICE) return true;
  return Boolean(row && row.status === 403 && row.code === "authentication_required");
}

/** Hide the false signed-in sentence while a local register session is in use. */
export function retailProblem(caught: unknown, fallback: string): string {
  if (isSignedInRequired(caught) && inTauri()) return LOCAL_COPY_NOTICE;
  return caught instanceof Error ? caught.message : fallback;
}

function requestReference(parsed: {
  requestId?: unknown;
  request_id?: unknown;
  error?: { details?: { request_id?: unknown; requestId?: unknown }; request_id?: unknown; requestId?: unknown };
}): string | null {
  const candidates = [
    parsed.requestId,
    parsed.request_id,
    parsed.error?.requestId,
    parsed.error?.request_id,
    parsed.error?.details?.requestId,
    parsed.error?.details?.request_id,
  ];
  for (const value of candidates) {
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

/** Turn a stored queue error into the server sentence. Raw API JSON is never shown. */
export function syncCenterError(message: string | null | undefined): string | null {
  if (!message) return null;
  const trimmed = message.trim();
  if (!trimmed.startsWith("{")) return message;
  try {
    const parsed = JSON.parse(trimmed) as {
      error?: { message?: unknown; details?: { request_id?: unknown; requestId?: unknown }; request_id?: unknown; requestId?: unknown };
      requestId?: unknown;
      request_id?: unknown;
    };
    const text = typeof parsed.error?.message === "string" ? parsed.error.message.trim() : "";
    if (!text) return "The server refused this change.";
    const reference = requestReference(parsed);
    return reference ? `${text} Reference: ${reference}` : text;
  } catch {
    return "The server refused this change.";
  }
}

