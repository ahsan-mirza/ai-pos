import { env } from "../config/env";

export class ApiRequestError extends Error {
  readonly status: number;
  readonly code: string | null;
  readonly api: string | null;
  readonly details: unknown;
  readonly fieldErrors: Record<string, string> | null;

  constructor(
    message: string,
    status: number,
    code: string | null = null,
    details: unknown = null,
    api: string | null = null,
    fieldErrors: Record<string, string> | null = null,
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
    this.api = api;
    this.fieldErrors = fieldErrors;
  }
}

const FEATURE_DENIALS = new Set([
  "UPGRADE_REQUIRED",
  "PLUGIN_REQUIRED",
  "COUNTRY_UNAVAILABLE",
  "FEATURE_DISABLED",
  "BUSINESS_TYPE_UNAVAILABLE",
  "SUBSCRIPTION_RESTRICTED",
]);

type FeatureDenialListener = (featureKey: string) => void;
let featureDenialListener: FeatureDenialListener | null = null;

/** The upgrade modal registers once. A denied API opens it without each screen repeating the rule. */
export function onFeatureDenied(listener: FeatureDenialListener): () => void {
  featureDenialListener = listener;
  return () => {
    if (featureDenialListener === listener) featureDenialListener = null;
  };
}

function notifyFeatureDenied(error: ApiRequestError): void {
  if (error.code === null || !FEATURE_DENIALS.has(error.code)) return;
  const details = error.details;
  const featureKey =
    details !== null && typeof details === "object" && "feature_key" in details
      ? String((details as { feature_key?: unknown }).feature_key ?? "")
      : "";
  if (featureKey === "") return;
  featureDenialListener?.(featureKey);
}

/** fetch() only throws when no response arrived: the server is down, the address is wrong, or CORS blocked it. */
function unreachable(): ApiRequestError {
  return new ApiRequestError(
    `Cannot reach the API at ${env.apiBaseUrl}. Check that the backend is running and that this site is allowed by its CORS settings.`,
    0,
    "api_unreachable",
  );
}

let accessToken: string | null = null;
let sessionEpoch = 0;

/** Invalidates 401 handling for requests that started before this session. */
export function bumpSessionEpoch(): void {
  sessionEpoch += 1;
}

/** Every call names its tenant; the API routes it to that tenant's database. */
function baseHeaders(): Record<string, string> {
  const headers: Record<string, string> = { "X-Client-Device": "web" };
  if (env.tenantDomain !== null) headers["X-Tenant-Domain"] = env.tenantDomain;
  return headers;
}
let onUnauthorized: (() => void) | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function getAccessToken(): string | null {
  return accessToken;
}

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorized = handler;
}

let renewer: (() => Promise<boolean>) | null = null;
let renewal: Promise<boolean> | null = null;
let renewalEpoch = 0;

/** The signed-in app registers one renewer. Replacing it drops a renewal that started earlier. */
export function setSessionRenewer(next: (() => Promise<boolean>) | null): void {
  renewalEpoch += 1;
  renewal = null;
  renewer = next;
}

/** One renewal at a time. Later 401s wait for that call instead of each starting another. */
export function requestSessionRenewal(): Promise<boolean> {
  if (renewer === null) return Promise.resolve(false);
  if (renewal === null) {
    const stamp = renewalEpoch;
    const run = renewer;
    const flight = run()
      .then((ok) => stamp === renewalEpoch && ok)
      .catch((error: unknown) => {
        if (stamp !== renewalEpoch) return false;
        throw error;
      });
    renewal = flight;
    void flight.finally(() => {
      if (renewal === flight) renewal = null;
    });
  }
  return renewal;
}

export function renewAccessToken<T>(): Promise<T> {
  return request<T>("POST", "/api/v1/auth/refresh", undefined, true, false);
}

async function parseError(response: Response): Promise<ApiRequestError> {
  try {
    const body = (await response.json()) as {
      detail?: unknown;
      error?: {
        message?: string;
        code?: string;
        api?: string;
        details?: unknown;
        field_errors?: Record<string, string>;
      };
    };
    if (body.error?.message) {
      return new ApiRequestError(
        body.error.message,
        response.status,
        body.error.code ?? null,
        body.error.details ?? null,
        body.error.api ?? null,
        body.error.field_errors ?? null,
      );
    }
    // Some proxies and older API builds still return FastAPI's { detail } shape.
    // Surface that useful message instead of replacing it with a generic status.
    if (typeof body.detail === "string" && body.detail.trim()) {
      const detail = body.detail.trim();
      const message = detail.toLowerCase() === "not found"
        ? "The requested API endpoint was not found. Check the API URL and backend version."
        : detail.endsWith(".") ? detail : `${detail}.`;
      return new ApiRequestError(message, response.status, null);
    }
  } catch {
    // Non-JSON error body.
  }
  return new ApiRequestError(`Request failed (${response.status}).`, response.status);
}

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  auth = true,
  renew = true,
  extra?: Record<string, string>,
): Promise<T> {
  return (await exchange<T>(method, path, body, auth, renew, extra)).data;
}

async function rejected<T>(response: Response, auth: boolean, renew: boolean, retry: () => Promise<T>, epoch: number): Promise<T> {
  const error = await parseError(response);
  if (auth && response.status === 401 && epoch === sessionEpoch) {
    if (renew) {
      try {
        if (await requestSessionRenewal()) return retry();
      } catch (caught) {
        if (caught instanceof ApiRequestError && caught.status === 0) throw caught;
      }
    }
    onUnauthorized?.();
  }
  notifyFeatureDenied(error);
  throw error;
}

async function exchange<T>(
  method: string,
  path: string,
  body?: unknown,
  auth = true,
  renew = true,
  extra?: Record<string, string>,
): Promise<{ data: T; headers: Headers }> {
  const epoch = sessionEpoch;
  const headers = baseHeaders();
  if (extra) Object.assign(headers, extra);
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (auth && accessToken !== null) headers.Authorization = `Bearer ${accessToken}`;
  let response: Response;
  try {
    response = await fetch(`${env.apiBaseUrl}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw unreachable();
  }
  if (!response.ok) {
    return rejected(response, auth, renew, () => exchange(method, path, body, auth, false, extra), epoch);
  }
  if (response.status === 204) return { data: undefined as T, headers: response.headers };
  return { data: (await response.json()) as T, headers: response.headers };
}

export function apiGet<T>(path: string): Promise<T> {
  return request<T>("GET", path);
}

export interface ApiPage<T> {
  rows: T[];
  /** Every record matching the filters, from the X-Total-Count header. */
  total: number;
}

/** GET one page of a list endpoint that takes `offset` + `limit` and reports X-Total-Count. */
export async function apiGetPage<T>(path: string, page: { offset: number; limit: number }): Promise<ApiPage<T>> {
  const separator = path.includes("?") ? "&" : "?";
  const { data, headers } = await exchange<T[]>(
    "GET",
    `${path}${separator}offset=${page.offset}&limit=${page.limit}`,
  );
  const total = Number(headers.get("X-Total-Count"));
  return { rows: data, total: Number.isFinite(total) && headers.has("X-Total-Count") ? total : data.length };
}

export function apiPost<T>(path: string, body: unknown, extra?: Record<string, string>): Promise<T> {
  return request<T>("POST", path, body, true, true, extra);
}

export function apiPatch<T>(path: string, body: unknown): Promise<T> {
  return request<T>("PATCH", path, body);
}

export function apiPut<T>(path: string, body: unknown): Promise<T> {
  return request<T>("PUT", path, body);
}

export function apiDelete(path: string): Promise<void> {
  return request<void>("DELETE", path);
}

/** Authenticated binary download, for PDFs. A body sends a POST (e.g. a list of labels to print). */
export async function apiBlob(path: string, body?: unknown, renew = true): Promise<Blob> {
  const epoch = sessionEpoch;
  const headers = baseHeaders();
  if (accessToken !== null) headers.Authorization = `Bearer ${accessToken}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  let response: Response;
  try {
    response = await fetch(`${env.apiBaseUrl}${path}`, {
      headers,
      method: body === undefined ? "GET" : "POST",
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw unreachable();
  }
  if (!response.ok) {
    return rejected(response, true, renew, () => apiBlob(path, body, false), epoch);
  }
  return response.blob();
}

/** Authenticated multipart upload; the browser sets the boundary header itself. */
export async function apiUpload<T>(path: string, form: FormData, renew = true): Promise<T> {
  const epoch = sessionEpoch;
  const headers = baseHeaders();
  if (accessToken !== null) headers.Authorization = `Bearer ${accessToken}`;
  let response: Response;
  try {
    response = await fetch(`${env.apiBaseUrl}${path}`, { method: "POST", headers, body: form });
  } catch {
    throw unreachable();
  }
  if (!response.ok) {
    return rejected(response, true, renew, () => apiUpload(path, form, false), epoch);
  }
  return (await response.json()) as T;
}

export function apiPublicPost<T>(path: string, body: unknown): Promise<T> {
  return request<T>("POST", path, body, false);
}

/** A call made as an activated device (the kitchen display), with its terminal token instead of a session. */
export async function apiTerminal<T>(method: "GET" | "POST", path: string, token: string, body?: unknown): Promise<T> {
  const headers = baseHeaders();
  headers["X-Terminal-Token"] = token;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  let response: Response;
  try {
    response = await fetch(`${env.apiBaseUrl}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw unreachable();
  }
  if (!response.ok) throw await parseError(response);
  return (await response.json()) as T;
}

/** Unauthenticated call to the tenant-free signup API on the bare domain; never sends a tenant or session. */
export async function apiSignup<T>(
  method: "GET" | "POST",
  path: string,
  options: { body?: unknown; token?: string | null; signal?: AbortSignal } = {},
): Promise<T> {
  const headers: Record<string, string> = { "X-Client-Device": "web" };
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (options.token) headers["X-Signup-Token"] = options.token;
  let response: Response;
  try {
    response = await fetch(`${env.signupApiBaseUrl}/api/v1/signup${path}`, {
      method,
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal,
    });
  } catch (error) {
    if (options.signal?.aborted || (error instanceof Error && error.name === "AbortError")) throw error;
    throw unreachable();
  }
  if (!response.ok) throw await parseError(response);
  return (await response.json()) as T;
}
