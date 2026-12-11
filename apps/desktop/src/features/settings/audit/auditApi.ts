import type {
  AuditActionType,
  AuditFacets,
  AuditLogDetail,
  AuditLogPage,
  AuditLogQuery,
  AuditSummary,
} from "@ai-pos/shared-types";
import { useCallback, useEffect, useRef, useState } from "react";
import { env, previewHeaders } from "../../../config/env";
import { currentAccessToken } from "../../auth/session";
import { inTauri } from "../../../lib/tauri";
import { RetailRequestError, retailCall } from "../../../lib/retailClient";
import {
  actionTypesForCategory,
  severityFilterToQuery,
  type AuditCategoryId,
  type AuditSeverity,
} from "./auditCategories";

export const PAGE_SIZE = 10;

export type RangePreset = "today" | "7d" | "30d" | "90d" | "custom";

export interface AuditFilterState {
  range: RangePreset;
  customFrom: string;
  customTo: string;
  userId: string;
  module: string;
  actionType: AuditActionType | "";
  severity: AuditSeverity | "";
  search: string;
  category: AuditCategoryId;
}

export const initialFilters: AuditFilterState = {
  range: "7d",
  customFrom: "",
  customTo: "",
  userId: "",
  module: "",
  actionType: "",
  severity: "",
  search: "",
  category: "all",
};

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
const addDays = (date: Date, days: number) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
const parseDay = (value: string) => {
  const [year, month, day] = value.split("-").map(Number);
  return year && month && day ? new Date(year, month - 1, day) : null;
};

/** Local-day bounds for the range picker; `to` is exclusive (the midnight after the last day). */
export function rangeBounds(filters: Pick<AuditFilterState, "range" | "customFrom" | "customTo">): {
  from?: Date;
  to?: Date;
} {
  const today = startOfDay(new Date());
  switch (filters.range) {
    case "today":
      return { from: today };
    case "7d":
      return { from: addDays(today, -6) };
    case "30d":
      return { from: addDays(today, -29) };
    case "90d":
      return { from: addDays(today, -89) };
    case "custom": {
      const from = parseDay(filters.customFrom) ?? undefined;
      const last = parseDay(filters.customTo);
      return { from, to: last ? addDays(last, 1) : undefined };
    }
  }
}

export function toQuery(filters: AuditFilterState): AuditLogQuery {
  const { from, to } = rangeBounds(filters);
  const severity = severityFilterToQuery(filters.severity);

  let actionType: AuditActionType[] | undefined;
  let sensitiveOnly: boolean | undefined = severity.sensitive_only;

  if (filters.actionType) {
    actionType = [filters.actionType];
  } else if (severity.action_type) {
    actionType = severity.action_type;
  } else if (filters.category === "security") {
    sensitiveOnly = true;
  } else {
    actionType = actionTypesForCategory(filters.category);
  }

  return {
    from: from?.toISOString(),
    to: to?.toISOString(),
    user_id: filters.userId || undefined,
    target_entity: filters.module || undefined,
    action_type: actionType,
    q: filters.search.trim() || undefined,
    sensitive_only: sensitiveOnly || undefined,
  };
}

export function queryString(query: AuditLogQuery, extra: Record<string, string | number> = {}): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === "") continue;
    if (Array.isArray(value)) value.forEach((item) => params.append(key, String(item)));
    else params.set(key, String(value));
  }
  for (const [key, value] of Object.entries(extra)) params.set(key, String(value));
  const text = params.toString();
  return text ? `?${text}` : "";
}

export function summarySince(filters: AuditFilterState): string {
  const { from } = rangeBounds(filters);
  return (from ?? startOfDay(new Date())).toISOString();
}

export type LoadState<T> =
  | { state: "loading"; data: T | null; cached: boolean }
  | { state: "ready"; data: T; cached: boolean }
  | { state: "error"; data: T | null; cached: boolean; message: string };

function messageOf(error: unknown): string {
  if (error instanceof RetailRequestError) {
    if (error.offline || error.status === 0) {
      return "The audit API is unreachable. Showing the last loaded records when available.";
    }
    if (error.status === 403) return "You do not have permission to view the audit trail.";
    return error.message;
  }
  return "Something went wrong while loading the audit trail.";
}

function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function blobFromBase64(value: string, type: string): Blob {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return new Blob([bytes], { type });
}

interface ShellBlobResult {
  status: number;
  filename?: string;
  content_base64?: string;
}

/** Download an authorized audit export (CSV or PDF). Max 5,000 rows server-side. */
export async function downloadAuditExport(
  query: AuditLogQuery,
  format: "csv" | "pdf",
): Promise<string> {
  const path = `/api/v1/audit-logs/export${queryString(query, { format })}`;
  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
  const fallback = `audit-trail-${stamp}.${format}`;
  const mime =
    format === "pdf" ? "application/pdf" : "text/csv;charset=utf-8";

  if (inTauri()) {
    const core = await import("@tauri-apps/api/core");
    try {
      const result = await core.invoke<ShellBlobResult>("retail_audit_export", { path });
      if (!result.content_base64) throw new RetailRequestError(0, "empty", "The export was empty.");
      const filename = result.filename || fallback;
      saveBlob(blobFromBase64(result.content_base64, mime), filename);
      return filename;
    } catch (caught) {
      const raw = String(caught);
      try {
        const parsed = JSON.parse(raw) as { status?: number; code?: string; message?: string };
        throw new RetailRequestError(
          parsed.status ?? 0,
          parsed.code ?? "rejected",
          parsed.message ?? "Audit export failed.",
        );
      } catch (inner) {
        if (inner instanceof RetailRequestError) throw inner;
        throw new RetailRequestError(0, "offline", raw);
      }
    }
  }

  let response: Response;
  try {
    const token = currentAccessToken();
    response = await fetch(`${env.apiBaseUrl}${path}`, {
      headers: { ...previewHeaders(), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    });
  } catch {
    throw new RetailRequestError(0, "offline", "The server is unreachable.");
  }
  if (!response.ok) {
    const value = (await response.json().catch(() => null)) as {
      error?: { code?: string; message?: string };
    } | null;
    throw new RetailRequestError(
      response.status,
      value?.error?.code ?? "rejected",
      value?.error?.message ?? "Audit export failed.",
    );
  }
  const disposition = response.headers.get("Content-Disposition");
  const match = disposition?.match(/filename="?([^"]+)"?/i);
  const filename = match?.[1] || fallback;
  saveBlob(await response.blob(), filename);
  return filename;
}

export async function fetchAuditPage(
  query: AuditLogQuery,
  offset: number,
  limit: number = PAGE_SIZE,
): Promise<AuditLogPage> {
  return retailCall<AuditLogPage>(
    "GET",
    `/api/v1/audit-logs${queryString(query, { limit, offset })}`,
  );
}

export async function fetchAuditSummary(since: string): Promise<AuditSummary> {
  return retailCall<AuditSummary>("GET", `/api/v1/audit-logs/summary${queryString({}, { since })}`);
}

export async function fetchAuditFacets(): Promise<AuditFacets> {
  return retailCall<AuditFacets>("GET", "/api/v1/audit-logs/facets");
}

export async function fetchAuditEntry(id: string): Promise<AuditLogDetail> {
  return retailCall<AuditLogDetail>("GET", `/api/v1/audit-logs/${encodeURIComponent(id)}`);
}

export function useAuditTrailData(
  query: AuditLogQuery,
  since: string,
  offset: number,
  limit: number,
  enabled: boolean,
  offline: boolean,
) {
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((value) => value + 1), []);
  const [page, setPage] = useState<LoadState<AuditLogPage>>({
    state: "loading",
    data: null,
    cached: false,
  });
  const [summary, setSummary] = useState<LoadState<AuditSummary>>({
    state: "loading",
    data: null,
    cached: false,
  });
  const [facets, setFacets] = useState<LoadState<AuditFacets>>({
    state: "loading",
    data: null,
    cached: false,
  });
  const [lastLoadedAt, setLastLoadedAt] = useState<string | null>(null);
  const pageCache = useRef<AuditLogPage | null>(null);
  const summaryCache = useRef<AuditSummary | null>(null);
  const facetsCache = useRef<AuditFacets | null>(null);
  const queryRef = useRef(query);
  queryRef.current = query;
  const queryKey = queryString(query);

  useEffect(() => {
    if (!enabled) return;
    let live = true;

    if (offline) {
      setPage({
        state: pageCache.current ? "ready" : "error",
        data: pageCache.current,
        cached: Boolean(pageCache.current),
        ...(pageCache.current
          ? {}
          : { message: "This register is offline. Connect to load the Business Pro audit trail." }),
      } as LoadState<AuditLogPage>);
      setSummary({
        state: summaryCache.current ? "ready" : "error",
        data: summaryCache.current,
        cached: Boolean(summaryCache.current),
        ...(summaryCache.current ? {} : { message: "Summary is unavailable offline." }),
      } as LoadState<AuditSummary>);
      setFacets({
        state: facetsCache.current ? "ready" : "error",
        data: facetsCache.current,
        cached: Boolean(facetsCache.current),
        ...(facetsCache.current ? {} : { message: "Filters are unavailable offline." }),
      } as LoadState<AuditFacets>);
      return;
    }

    setPage((current) => ({
      state: "loading",
      data: current.data,
      cached: current.cached,
    }));
    setSummary((current) => ({
      state: "loading",
      data: current.data,
      cached: current.cached,
    }));

    void Promise.allSettled([
      fetchAuditPage(queryRef.current, offset, limit),
      fetchAuditSummary(since),
      facetsCache.current ? Promise.resolve(facetsCache.current) : fetchAuditFacets(),
    ]).then((results) => {
      if (!live) return;
      const [pageResult, summaryResult, facetsResult] = results;
      let anyOk = false;

      if (pageResult.status === "fulfilled") {
        pageCache.current = pageResult.value;
        setPage({ state: "ready", data: pageResult.value, cached: false });
        anyOk = true;
      } else {
        setPage({
          state: "error",
          data: pageCache.current,
          cached: Boolean(pageCache.current),
          message: messageOf(pageResult.reason),
        });
      }

      if (summaryResult.status === "fulfilled") {
        summaryCache.current = summaryResult.value;
        setSummary({ state: "ready", data: summaryResult.value, cached: false });
        anyOk = true;
      } else {
        setSummary({
          state: "error",
          data: summaryCache.current,
          cached: Boolean(summaryCache.current),
          message: messageOf(summaryResult.reason),
        });
      }

      if (facetsResult.status === "fulfilled") {
        facetsCache.current = facetsResult.value;
        setFacets({ state: "ready", data: facetsResult.value, cached: false });
        anyOk = true;
      } else {
        setFacets({
          state: "error",
          data: facetsCache.current,
          cached: Boolean(facetsCache.current),
          message: messageOf(facetsResult.reason),
        });
      }

      if (anyOk) setLastLoadedAt(new Date().toISOString());
    });

    return () => {
      live = false;
    };
    // queryKey stands in for the full AuditLogQuery object.
  }, [enabled, offline, offset, limit, since, version, queryKey]);

  return { page, summary, facets, reload, lastLoadedAt };
}

export function useAuditEntry(id: string | null, offline: boolean): LoadState<AuditLogDetail> | null {
  const [state, setState] = useState<LoadState<AuditLogDetail> | null>(null);
  const cache = useRef<Map<string, AuditLogDetail>>(new Map());

  useEffect(() => {
    if (!id) {
      setState(null);
      return;
    }
    const cached = cache.current.get(id) ?? null;
    if (offline) {
      setState(
        cached
          ? { state: "ready", data: cached, cached: true }
          : {
              state: "error",
              data: null,
              cached: false,
              message: "Event details need a live connection.",
            },
      );
      return;
    }
    let live = true;
    setState({ state: "loading", data: cached, cached: Boolean(cached) });
    fetchAuditEntry(id)
      .then((data) => {
        if (!live) return;
        cache.current.set(id, data);
        setState({ state: "ready", data, cached: false });
      })
      .catch((error: unknown) => {
        if (!live) return;
        setState({
          state: "error",
          data: cached,
          cached: Boolean(cached),
          message: messageOf(error),
        });
      });
    return () => {
      live = false;
    };
  }, [id, offline]);

  return state;
}
