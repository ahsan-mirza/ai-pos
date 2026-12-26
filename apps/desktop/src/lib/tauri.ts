import type {
  Availability,
  Customer,
  DesktopAuditActionType,
  ModuleSettings,
  PosPolicy,
  ProductSearchHit,
  ProductUpsert,
  Quote,
  QuoteUpsert,
  Receipt,
  ReceiptLanguage,
  ReceiptProfile,
  ReturnUpsert,
  SaleUpsert,
  SyncEvent,
} from "@ai-pos/shared-types";
import { env } from "../config/env";
import { shareInflight } from "./inflight";

const inflight = {
  flush: { current: null as Promise<SyncReport> | null },
  flushForce: { current: null as Promise<SyncReport> | null },
  connectivity: { current: null as Promise<ConnectivityStatus> | null },
  currency: { current: null as Promise<CurrencySnapshot> | null },
  products: { current: null as Promise<CatalogSnapshot> | null },
  bills: { current: null as Promise<number> | null },
  expenses: { current: null as Promise<{ uploaded: number; pending: number; failed: number; message: string }> | null },
};

export const QUEUE_CHANGED_EVENT = "pos-queue-changed";

function noteQueueChanged(): void {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(QUEUE_CHANGED_EVENT));
}

export interface SyncReport {
  pending: number;
  applied: number;
  duplicates: number;
  message: string;
  /** Rows the catalogue pull wrote. The selling grid re-reads SQLite when this is above zero. */
  catalogue_changes?: number;
}

export interface BatchStatus {
  status: "pending" | "synced" | "rejected" | "needs_attention" | "failed" | "conflict" | "discarded";
  error: string | null;
}

export interface CatalogSnapshot {
  products: ProductUpsert[];
  source: "api" | "cache";
  message: string | null;
  /** True when these rows were already on disk and nothing was downloaded. */
  unchanged?: boolean;
}

export interface CashierProfile {
  id: string;
  username: string;
  full_name: string;
  store_id: string | null;
  role_name: string;
  permissions: string[];
  /** Largest discount (basis points) given without a manager; null uses the business default. */
  max_discount_bps?: number | null;
  /** Paid add-ons this cashier may use. Absent on an older till build. */
  addon_modules?: string[];
  /** Unix seconds of the last online unlock that refreshed add-on access. */
  addon_synced_at?: number;
  /** Profile photo from the last online unlock. Absent offline until the next successful sign-in. */
  avatar_url?: string | null;
}

export interface CashierSession {
  user: CashierProfile;
  mode: "online" | "offline";
  unlocked_at: number;
}

export interface AppUpdate {
  version: string;
  notes: string | null;
  sha256: string;
  url: string;
  pubDate?: string | null;
}

export type UpdateCheckStatus = "up_to_date" | "available" | "offline" | "not_activated" | "error" | string;

export interface UpdateCheckReport {
  status: UpdateCheckStatus;
  currentVersion: string;
  update: AppUpdate | null;
  message: string;
  checkedAt: number;
}

/** Null when this version is current, or when the till cannot reach the server. */
export function checkAppUpdate(): Promise<AppUpdate | null> {
  return invoke<AppUpdate | null>("check_app_update");
}

/** Structured check for Settings → Updates (up to date vs offline vs available). */
export function checkAppUpdateStatus(): Promise<UpdateCheckReport> {
  return invoke<UpdateCheckReport>("check_app_update_status");
}

/** Downloads the published installer, runs it silently, then the installer restarts the register. */
export function installAppUpdate(): Promise<void> {
  return invoke("install_app_update");
}

export function pinLogin(username: string, pin: string): Promise<CashierSession> {
  return invoke<CashierSession>("pin_login", { username, pin });
}

export interface StoredCataloguePreference {
  value: string;
  updated_at: string;
  revision: number;
  dirty: boolean;
}

/** This register's SQLite copy of one cashier's catalogue view. The sales queue is not used. */
export function readCataloguePreference(tenantId: string, userId: string): Promise<StoredCataloguePreference | null> {
  return invoke<StoredCataloguePreference | null>("read_catalogue_preference", { tenantId, userId });
}

export function writeCataloguePreference(input: {
  tenantId: string;
  userId: string;
  value: string;
  updatedAt: string;
  revision: number;
  dirty: boolean;
}): Promise<StoredCataloguePreference> {
  return invoke<StoredCataloguePreference>("write_catalogue_preference", {
    tenantId: input.tenantId,
    userId: input.userId,
    value: input.value,
    updatedAt: input.updatedAt,
    revision: input.revision,
    dirty: input.dirty,
  });
}

export interface RegisterCashier {
  id: string;
  display_name: string;
  initials: string;
  role_label: string;
  avatar_url: string | null;
}

export function listRegisterCashiers(): Promise<RegisterCashier[]> {
  return invoke<RegisterCashier[]>("list_cashiers");
}

export function unlockSelectedCashier(userId: string, pin: string): Promise<CashierSession> {
  return invoke<CashierSession>("unlock_cashier", { userId, pin });
}

export function currentSession(): Promise<CashierSession | null> {
  return invoke<CashierSession | null>("current_session");
}

/** Exchanges one connection file. The app restarts onto the server-verified demo tenant. */
export function enrollDemoFile(path: string): Promise<TerminalStatus> {
  return invoke<TerminalStatus>("enroll_demo_file", { path });
}

export function takeDemoNotice(): Promise<string | null> {
  return invoke<string | null>("take_demo_notice");
}

/** Server-issued demo POS session. Production registers keep the cashier PIN. */
export function openDemoSession(): Promise<CashierSession> {
  return invoke<CashierSession>("open_demo_session");
}

/** Clears this PC's demo token and local demo database. Shared server data stays. */
export function exitDemo(): Promise<void> {
  return invoke("exit_demo");
}

export function lockSession(): Promise<void> {
  return invoke("lock_session");
}

const PREVIEW_TERMINAL_KEY = "ai-pos.preview-terminal";

interface TauriBridge {
  invoke: (command: string, args?: Record<string, unknown>) => Promise<unknown>;
}

function bridge(): TauriBridge | null {
  if (typeof window === "undefined") return null;
  const internals = (window as Window & { __TAURI_INTERNALS__?: { invoke?: unknown } }).__TAURI_INTERNALS__;
  return typeof internals?.invoke === "function" ? (internals as TauriBridge) : null;
}

/** True only inside the desktop window. A browser tab on the Vite URL has no Tauri bridge. */
export function inTauri(): boolean {
  return bridge() !== null;
}

/** Activated identity of this register (no device token; that stays in Rust). */
export interface TerminalStatus {
  activated: boolean;
  source: "activation" | "env" | "none" | "recovery";
  tenant_slug: string;
  tenant_name: string;
  tenant_domain: string;
  tenant_url: string;
  store_id: string;
  store_code: string;
  store_name: string;
  register_id: string;
  register_code: string;
  register_name: string;
  demo?: boolean;
  entitlement_code?: string;
  readiness?: string;
  single_terminal_offline_stock?: boolean;
}

export interface ReadinessReport {
  entitlement_code: string;
  readiness: string;
  message: string;
  single_terminal_offline_stock: boolean;
}

export function bootstrapReadiness(
  capabilitySnapshot: boolean,
  serverSubscriptionBlocked: boolean,
): Promise<ReadinessReport> {
  return invoke("bootstrap_readiness", { capabilitySnapshot, serverSubscriptionBlocked });
}

export function terminalStatus(): Promise<TerminalStatus> {
  return invoke<TerminalStatus>("terminal_status");
}

interface ActivationResponse {
  tenant_slug: string;
  tenant_name: string;
  tenant_domain: string;
  tenant_url: string;
  store_id: string;
  store_code: string;
  store_name: string;
  register_id: string;
  register_code: string;
  register_name: string;
  device_token: string;
}

interface PreviewTerminal {
  status: TerminalStatus;
  device_token: string;
}

function baseDomain(): string {
  const raw = import.meta.env.VITE_TENANT_BASE_DOMAIN;
  const value = typeof raw === "string" ? raw.trim() : "";
  return (value || "axizpos.com").replace(/^\./, "").toLowerCase();
}

function directIp(host: string): boolean {
  return /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host) || host.includes(":");
}

export function readPreviewTerminal(): PreviewTerminal | null {
  if (typeof localStorage === "undefined") return null;
  const raw = localStorage.getItem(PREVIEW_TERMINAL_KEY);
  if (raw === null) return null;
  try {
    const parsed = JSON.parse(raw) as PreviewTerminal;
    if (!parsed.status?.activated || parsed.device_token === "") return null;
    return parsed;
  } catch {
    return null;
  }
}

export function applyPreviewTerminal(saved: PreviewTerminal): void {
  env.apiKey = saved.device_token;
  env.storeId = saved.status.store_id;
  if (saved.status.tenant_domain) env.tenantDomain = saved.status.tenant_domain;
}

export interface ActivationDecision {
  decision: string;
  kind: string;
  same_tenant: boolean;
  same_store: boolean;
  blocked: boolean;
  code: string;
  message: string;
  signing_ready: boolean;
  pending_sales: number;
  pending_returns: number;
  pending_cash_movements: number;
}

async function postActivationCheck(subdomain: string, activationKey: string, path: string): Promise<ActivationDecision> {
  const slug = subdomain.trim().toLowerCase();
  const host = baseDomain();
  const apiBaseUrl = directIp(host) ? `http://${host}` : env.apiBaseUrl;
  const key = activationKey.toUpperCase().replace(/[^A-Z0-9]/g, "");
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Tenant-Domain": slug },
      body: JSON.stringify({ store_code: slug, activation_key: key, local: {} }),
    });
  } catch {
    throw new Error("[network] Cannot reach the server. Check the store code and the internet connection.");
  }
  const body = (await response.json().catch(() => null)) as ActivationDecision | { error?: { code?: string; message?: string } } | null;
  if (!response.ok || body === null || !("code" in body)) {
    const detail = body && "error" in body ? body.error : null;
    const message = detail?.message || `Activation could not be checked (${response.status}).`;
    throw new Error(detail?.code ? `[${detail.code}] ${message}` : message);
  }
  return body;
}

/** Asks the target store what this key would do. The key is not consumed. */
export async function preflightActivation(subdomain: string, activationKey: string): Promise<ActivationDecision> {
  if (inTauri()) return invoke<ActivationDecision>("activation_preflight", { subdomain, activationKey });
  return postActivationCheck(subdomain, activationKey, "/api/v1/terminals/activation-preflight");
}

export function exportPendingRecords(): Promise<string[]> {
  return invoke<string[]>("export_pending_records");
}

export function archivePendingForMigration(targetStore: string): Promise<string> {
  return invoke<string>("archive_pending_for_migration", { targetStore });
}

/** The desktop window stores this in terminal.bin. The browser preview calls the same API and keeps the token locally. */
export async function activateTerminal(subdomain: string, activationKey: string): Promise<TerminalStatus> {
  if (inTauri()) return invoke<TerminalStatus>("activate_terminal", { subdomain, activationKey });
  const slug = subdomain.trim().toLowerCase();
  const host = baseDomain();
  // Stores share one host. The API tenant is the store code, not slug.axizpos.com.
  const domain = slug;
  const apiBaseUrl = directIp(host) ? `http://${host}` : env.apiBaseUrl;
  const key = activationKey.toUpperCase().replace(/[^A-Z0-9]/g, "");
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}/api/v1/terminals/activate`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Tenant-Domain": domain },
      body: JSON.stringify({ activation_key: key, machine_name: "Browser preview" }),
    });
  } catch {
    throw new Error("Cannot reach the server. Check the store code and the internet connection.");
  }
  const body = (await response.json().catch(() => null)) as { error?: { code?: string; message?: string } } | ActivationResponse | null;
  if (!response.ok || body === null || !("device_token" in body)) {
    const detail = body && "error" in body ? body.error : null;
    const message = detail?.message || `Activation failed (${response.status}).`;
    throw new Error(detail?.code ? `[${detail.code}] ${message}` : message);
  }
  const status: TerminalStatus = {
    activated: true,
    source: "activation",
    tenant_slug: body.tenant_slug,
    tenant_name: body.tenant_name,
    tenant_domain: body.tenant_domain || domain,
    tenant_url: body.tenant_url,
    store_id: body.store_id,
    store_code: body.store_code,
    store_name: body.store_name,
    register_id: body.register_id,
    register_code: body.register_code,
    register_name: body.register_name,
  };
  const saved = { status, device_token: body.device_token };
  localStorage.setItem(PREVIEW_TERMINAL_KEY, JSON.stringify(saved));
  applyPreviewTerminal(saved);
  return status;
}

export function deactivateTerminal(username: string, pin: string): Promise<void> {
  return invoke("deactivate_terminal", { username, pin });
}

/** The activated register's device token, so the cashier screen can open the table socket. */
export function terminalApiKey(): Promise<string> {
  return invoke<string>("terminal_api_key");
}

/** Keeps the latest table-sync frames in the register's SQLite file when the cloud socket blips. */
export function cacheTableEvent(storeId: string, payload: string): Promise<void> {
  return invoke("cache_table_event", { storeId, payload });
}

async function invoke<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  if (bridge() === null) {
    throw new Error("This action only works in the AxizPOS window.");
  }
  const core = await import("@tauri-apps/api/core");
  return core.invoke<T>(command, args);
}

export interface TerminalAllocationBalance {
  product_id: string;
  allocation_id: string;
  remaining: number;
}

export function terminalAllocationBalances(): Promise<TerminalAllocationBalance[]> {
  return invoke<TerminalAllocationBalance[]>("terminal_allocation_balances");
}

export interface RegisterStaffRow {
  user_id: string;
  username: string;
  full_name: string;
  role_name: string;
  store_id: string;
  provisioning_status: string;
  is_active: number;
}

export interface StaffSeatReport {
  trusted: boolean;
  limit: number | null;
  active: number;
}

export function listRegisterStaff(): Promise<RegisterStaffRow[]> {
  return invoke<RegisterStaffRow[]>("list_register_staff");
}

export function registerStaffSeats(): Promise<StaffSeatReport> {
  return invoke<StaffSeatReport>("register_staff_seats");
}

export function createRegisterStaff(input: {
  username: string;
  fullName: string;
  roleName: string;
  pin: string;
  permissions?: string[];
}): Promise<string> {
  return invoke<string>("create_register_staff", {
    username: input.username,
    fullName: input.fullName,
    roleName: input.roleName,
    pin: input.pin,
    permissions: input.permissions ?? null,
  });
}

export function editRegisterStaff(input: {
  userId: string;
  fullName: string;
  roleName: string;
  permissions?: string[];
}): Promise<void> {
  return invoke("edit_register_staff", {
    userId: input.userId,
    fullName: input.fullName,
    roleName: input.roleName,
    permissions: input.permissions ?? null,
  });
}

export function resetRegisterStaffPin(userId: string, pin: string): Promise<void> {
  return invoke("reset_register_staff_pin", { userId, pin });
}

export function disableRegisterStaff(userId: string): Promise<void> {
  return invoke("disable_register_staff", { userId });
}

export function submitStaffProvisioning(): Promise<string> {
  return invoke<string>("submit_staff_provisioning");
}

export function searchProductsLocal(query: string, limit = 50): Promise<ProductSearchHit<ProductUpsert>[]> {
  return invoke<ProductSearchHit<ProductUpsert>[]>("search_products", { query, limit });
}

export function searchProductsViaShell(query: string, limit = 50): Promise<ProductSearchHit<ProductUpsert>[]> {
  return invoke<ProductSearchHit<ProductUpsert>[]>("remote_search", { query, limit });
}

export function checkBranchesViaShell(params: { productId?: string; serial?: string }): Promise<Availability> {
  return invoke<Availability>("check_branches", { productId: params.productId ?? null, serial: params.serial ?? null });
}

export function enqueueBatch(batchId: string, events: SyncEvent[]): Promise<void> {
  const queued = events.map((event) => ({ id: crypto.randomUUID(), ...event }));
  return invoke("enqueue_events", { batchId, events: queued }).then(() => {
    noteQueueChanged();
  });
}

export function batchStatus(batchId: string): Promise<BatchStatus | null> {
  return invoke<BatchStatus | null>("batch_status", { batchId });
}

export function flushSync(force = false): Promise<SyncReport> {
  if (!inTauri()) {
    return Promise.resolve({
      pending: 0,
      applied: 0,
      duplicates: 0,
      message: "Sync runs on the desktop register shell.",
    });
  }
  const slot = force ? inflight.flushForce : inflight.flush;
  return shareInflight(slot, () =>
    invoke<SyncReport>("flush_sync", { force }).then((report) => {
      noteQueueChanged();
      return report;
    }),
  );
}

export interface LocalBillKpis {
  count: number;
  sales_cents: number;
  returns: number;
  cancelled: number;
  currency: string;
}

export function localBillArchive<T>(from: string, to: string, query = ""): Promise<{ bills: T[]; kpis: LocalBillKpis }> {
  return invoke("list_local_bills", { from, to, query });
}

export function pullLocalBills(): Promise<number> {
  return shareInflight(inflight.bills, () => invoke<number>("pull_local_bills"));
}

export function rememberLocalBills(bills: readonly unknown[]): Promise<number> {
  return invoke<number>("remember_local_bills", { bills });
}

export function pendingCount(): Promise<number> {
  return invoke<number>("pending_count");
}

export function refreshProducts(): Promise<CatalogSnapshot> {
  return shareInflight(inflight.products, () => invoke<CatalogSnapshot>("refresh_products"));
}

/** Products already stored on this till. Does not call the API. */
export function cachedProducts(): Promise<ProductUpsert[]> {
  return invoke<ProductUpsert[]>("cached_products");
}

/** `updated_at:count` from the API. The register downloads products only when this string changes. */
export function catalogRevision(): Promise<string> {
  return invoke<string>("catalog_revision");
}

export interface CurrencySnapshot {
  currency: string | null;
  tax: {
    enforced: boolean;
    prices_include_vat: boolean;
    standard_rate_bps: number;
    trn: string | null;
    legal_name: string | null;
    legal_name_ar: string | null;
    tax_authority?: "fta" | "zatca";
    /** Last change on the business-settings row. Empty when the server did not send one. */
    updated_at?: string | null;
    updated_by_name?: string | null;
    country?: string | null;
    location?: string | null;
    timezone?: string | null;
    entitlement_revision?: number | null;
  } | null;
  /** Null when the API has never sent a profile: every module stays on. */
  profile: {
    tenant_id?: string | null;
    business_profile: string | null;
    capabilities: string[];
    planned_capabilities: string[];
    module_settings?: Partial<ModuleSettings> | null;
    practice_mode?: boolean;
    pos_policy?: Partial<PosPolicy> | null;
    entitlement_revision?: number;
  } | null;
  /** Receipt branding and this branch's contact lines; null until the register has fetched them once. */
  receipt?: ReceiptProfile | null;
  source: "api" | "cache" | "seed";
  message: string | null;
}

export interface SeriesStatus {
  registered: boolean;
  device_code: string | null;
  message: string | null;
}

export function refreshSeries(): Promise<SeriesStatus> {
  return invoke<SeriesStatus>("refresh_series");
}

/** Next number in this register's offline series, or null when the API numbers its documents. */
export function nextDocumentNumber(docType: "INV" | "CN" | "Z"): Promise<string | null> {
  return invoke<string | null>("next_document_number", { docType });
}

export interface PrinterSettings {
  transport: "none" | "tcp" | "windows" | "serial" | "ble";
  address: string;
  paper_dots: 384 | 512 | 576;
  /** Visual GS v 0 raster (default) or plain-text ESC/POS fallback. */
  print_mode?: "raster" | "text";
  drawer_kick: boolean;
  auto_print: boolean;
  copies: number;
  /** 0 is drawer pin 2. 1 is drawer pin 5. */
  drawer_pin?: number;
  /** Pulse on-time in units of 2 ms. */
  drawer_on?: number;
  /** Pulse off-time in units of 2 ms. */
  drawer_off?: number;
  auto_discover?: boolean;
  previous_address?: string;
  saved_driver?: string;
  saved_port?: string;
  saved_model?: string;
  user_selected?: boolean;
  /** Windows object GUID when the spooler returned one. */
  saved_identity?: string;
  /** windows, usb, network, wifi, serial, bluetooth-classic, bluetooth-ble, or none. */
  connection_kind?: string;
  protocol?: string;
  bluetooth_identity?: string;
  /** Stored as candidate unless the printer is offline, missing, unsupported, or in error. */
  verification?: string;
  /** Compatibility-list id. Empty until a cashier chooses a drawer. */
  drawer_profile?: string;
  /** Confirmed printer drawer-port voltage: "12", "24", or empty. */
  host_voltage?: string;
  /** Card and other non-cash tenders stay closed unless this is on. */
  open_on_non_cash?: boolean;
  /** printer, separate, or none. Empty keeps the printer kick path. */
  drawer_connection?: "printer" | "separate" | "none" | "";
  /** usb, serial, network, or vendor when the drawer is a separate device. */
  drawer_controller_kind?: string;
  drawer_controller_address?: string;
  drawer_controller_protocol?: string;
}

export interface BluetoothSerialPort {
  device: string;
  port: string;
  pairing: string;
  connection: string;
  protocol: string;
}

export interface InstalledPrinter {
  name: string;
  driver: string;
  port: string;
  status: number;
  statusLabel: string;
  unavailable: boolean;
  compatibility: "compatible" | "candidate" | "unsupported" | "unavailable" | "not_found" | string;
  supportsDrawerKick: boolean;
  connection: string;
  profileId: string;
  manufacturer?: string;
  /** Spooler object GUID when Windows returned one. */
  identity?: string;
  openable?: boolean;
  /** ready, offline, unavailable, or virtual. */
  availability?: string;
  /** escpos, windows-gdi, or none. */
  printTransport?: string;
  defaultDatatype?: string;
  driverVersion?: string;
  capabilities?: string;
}

export interface RasterJob {
  width: number;
  height: number;
  data: number[];
  kick_drawer: boolean;
  line_count?: number;
  document_number?: string;
  subtotal_cents?: number;
  tax_cents?: number;
  discount_cents?: number;
  total_cents?: number;
  /** Used by text-only Windows drivers, which drop a receipt picture. */
  plain_text?: string;
}

export function refreshRegisterPermissions(): Promise<string[]> {
  return invoke<string[]>("refresh_register_permissions");
}

export function printerSettings(): Promise<PrinterSettings> {
  return invoke<PrinterSettings>("printer_settings");
}

/** Reachability only. A successful open does not mean the printer has printed. */
export interface PrinterProbe {
  configured: boolean;
  transport: string;
  address: string;
  reachable: boolean;
  reachError: string | null;
  lastOkAt: number | null;
  lastError: string | null;
  lastErrorAt: number | null;
  lastKickOkAt: number | null;
  lastKickError: string | null;
  lastKickAttemptAt: number | null;
  drawerKick: boolean;
  printing: boolean;
  printerStatus: "not_configured" | "missing" | "offline" | "unavailable" | "ready" | string;
  driver: string | null;
  port: string | null;
  discoveredAt: number | null;
  drawerOpenState: "not_reported" | string;
  compatibility: string;
  supportsDrawerKick: boolean;
  connection: string;
  discoveryOutcome: string;
  previousAddress: string;
  autoDiscover: boolean;
  model: string;
  driverVersion: string | null;
  printTransport?: string;
  capabilities?: string;
  drawerProfile?: string;
  hostVoltage?: string;
  openOnNonCash?: boolean;
  /** printer, separate, or none. */
  drawerConnection?: "printer" | "separate" | "none" | string;
  /** off, printer, blocked, or ready. */
  drawerStatus?: string;
  drawerControllerKind?: string;
}

export function probePrinter(): Promise<PrinterProbe> {
  return invoke<PrinterProbe>("probe_printer");
}

export function listWindowsPrinters(): Promise<InstalledPrinter[]> {
  return invoke<InstalledPrinter[]>("list_windows_printers");
}

export function listBluetoothPrinters(): Promise<BluetoothSerialPort[]> {
  return invoke<BluetoothSerialPort[]>("list_bluetooth_printers");
}

export interface SerialPort {
  device: string;
  port: string;
  connection: string;
}

export function listSerialPorts(): Promise<SerialPort[]> {
  return invoke<SerialPort[]>("list_serial_ports");
}

export interface ConnectivityStatus {
  state: "online" | "offline" | "reconnecting" | "not_activated" | "revoked";
  kind: string;
  server: string;
  message: string;
}

export function connectivityStatus(): Promise<ConnectivityStatus> {
  return shareInflight(inflight.connectivity, () => invoke<ConnectivityStatus>("connectivity_status"));
}

export interface StorageStats {
  databaseBytes: number;
  databaseBudgetBytes: number;
  availableBytes: number;
  cacheBytes: number;
}

export function storageStats(): Promise<StorageStats> {
  return invoke<StorageStats>("storage_stats");
}

export function clearDisposableCache(): Promise<{ removed: number; message: string }> {
  return invoke<{ removed: number; message: string }>("clear_disposable_cache");
}

export function exportRegisterDiagnostics(): Promise<{ path: string }> {
  return invoke<{ path: string }>("export_register_diagnostics");
}

export interface LocalExpenseRow {
  id: string;
  idempotencyKey: string;
  storeId: string;
  payload: Record<string, unknown>;
  status: "pending_sync" | "pending_review" | "synced" | "failed";
  detail: string;
  error: string;
  attempts: number;
  serverId: string;
  totalCents: number;
  paidFrom: string;
  createdAt: number;
}

export function saveLocalExpense(draft: {
  storeId: string;
  payload: Record<string, unknown>;
  totalCents: number;
  paidFrom: string;
  idempotencyKey: string;
}): Promise<LocalExpenseRow> {
  return invoke<LocalExpenseRow>("save_local_expense", { draft });
}

export function listLocalExpenses(storeId: string): Promise<LocalExpenseRow[]> {
  return invoke<LocalExpenseRow[]>("list_local_expenses", { storeId });
}

export function rememberPettyBalance(storeId: string, balanceCents: number): Promise<void> {
  return invoke("remember_petty_balance", { storeId, balanceCents });
}

export function flushLocalExpenses(): Promise<{ uploaded: number; pending: number; failed: number; message: string }> {
  return shareInflight(inflight.expenses, () => invoke("flush_local_expenses"));
}

export function savePrinterSettings(settings: PrinterSettings): Promise<PrinterSettings> {
  return invoke<PrinterSettings>("save_printer_settings", { settings });
}

export function printRaster(job: RasterJob): Promise<void> {
  return invoke("print_receipt", { job });
}

export function openCashDrawer(): Promise<void> {
  return invoke("open_cash_drawer");
}

export function openDocumentPdf(
  kind: "invoice" | "credit_note" | "gift_receipt",
  id: string,
  number: string,
): Promise<string> {
  return invoke<string>("open_document_pdf", { kind, id, number });
}

export interface LocalShift {
  id: string;
  opened_at: string;
  opened_by_name: string;
  opening_float_cents: number;
  currency: string;
  status: "OPEN" | "CLOSED";
  closed_at: string | null;
  closed_by_name: string | null;
  counted_cash_cents: number | null;
  expected_cash_cents: number | null;
  z_number: string | null;
}

export interface ShiftSummary {
  shift: LocalShift;
  sales_count: number;
  sales_total_cents: number;
  /** Tips on top of the sales, owed to staff; cash tips are already in the drawer. */
  tips_cents?: number;
  tenders: Record<string, number>;
  returns_count: number;
  refund_tenders: Record<string, number>;
  pay_in_cents: number;
  pay_out_cents: number;
  drops_cents: number;
  no_sale_count: number;
  /** Zero while the shift is open for cashiers without pos:shift_manage (blind count). */
  expected_cash_cents: number;
  /** Foreign cash received per currency, in that currency's minor units. */
  foreign_cash?: Record<string, number>;
}

export interface ShiftSaleLine {
  id: string;
  name: string;
  sku: string;
  quantity: number;
  returned_quantity: number;
  unit_price_cents: number;
  discount_cents: number;
  tax_cents: number;
  line_total_cents: number;
}

export interface ShiftTender {
  method: string;
  amount_cents: number;
}

export interface ShiftSaleRow {
  id: string;
  invoice_number: string;
  sold_at: string;
  customer_name: string;
  item_count: number;
  quantity: number;
  returned_quantity: number;
  gross_cents: number;
  discount_cents: number;
  tax_cents: number;
  total_cents: number;
  refunded_cents: number;
  payment: string;
  status: string;
  sync_status: string;
  lines: ShiftSaleLine[];
  tenders: ShiftTender[];
}

export interface ShiftReturnRow {
  id: string;
  credit_note_number: string;
  original_sale_id: string;
  original_invoice: string;
  processed_at: string;
  total_refund_cents: number;
  sync_status: string;
  item_count: number;
}

export interface ShiftHistory {
  sales: ShiftSaleRow[];
  returns: ShiftReturnRow[];
}

export function shiftHistory(shiftId?: string): Promise<ShiftHistory> {
  return invoke<ShiftHistory>("shift_history", { shiftId: shiftId ?? null });
}

export function recentShifts(limit = 12): Promise<LocalShift[]> {
  return invoke<LocalShift[]>("recent_shifts", { limit });
}

export type CashMovementKind = "PAY_IN" | "PAY_OUT" | "CASH_DROP" | "NO_SALE";

export interface LocalTimeEntry {
  id: string;
  user_name: string;
  clock_in_at: string;
  clock_out_at: string | null;
  break_minutes: number;
}

export function clockStatus(): Promise<LocalTimeEntry | null> {
  return invoke<LocalTimeEntry | null>("clock_status");
}

export function clockIn(input: { id: string; at: string }): Promise<LocalTimeEntry> {
  return invoke<LocalTimeEntry>("clock_in", { input });
}

export function clockOut(input: { at: string; break_minutes: number }): Promise<LocalTimeEntry> {
  return invoke<LocalTimeEntry>("clock_out", { input });
}

export function onDuty(): Promise<LocalTimeEntry[]> {
  return invoke<LocalTimeEntry[]>("on_duty");
}

export function currentShift(): Promise<LocalShift | null> {
  return invoke<LocalShift | null>("current_shift");
}

export function openShift(input: { id: string; opened_at: string; opening_float_cents: number; currency: string }): Promise<LocalShift> {
  return invoke<LocalShift>("open_shift", { input });
}

export function recordCashMovement(input: {
  id: string;
  kind: CashMovementKind;
  amount_cents: number;
  reason: string;
  occurred_at: string;
}): Promise<void> {
  return invoke("record_cash_movement", { input });
}

export function shiftSummary(shiftId?: string): Promise<ShiftSummary | null> {
  return invoke<ShiftSummary | null>("shift_summary", { shiftId: shiftId ?? null });
}

export function closeShift(input: {
  closed_at: string;
  counted_cash_cents: number;
  z_number: string | null;
  notes: string;
  counted_foreign?: Record<string, number>;
}): Promise<ShiftSummary> {
  return invoke<ShiftSummary>("close_shift", { input });
}

export interface QueuedBatch {
  batch_id: string;
  status: "pending" | "synced" | "rejected" | "needs_attention" | "failed" | "conflict" | "discarded";
  entity_types: string[];
  event_count: number;
  attempts: number;
  last_error: string | null;
  created_at: string;
  last_attempt_at?: string | null;
  summary: string;
}

export function listBatches(status: QueuedBatch["status"] | "attention" | null, limit = 50): Promise<QueuedBatch[]> {
  if (!inTauri()) return Promise.resolve([]);
  return invoke<QueuedBatch[]>("list_batches", { status, limit });
}

export function requeueStopped(): Promise<number> {
  if (!inTauri()) return Promise.resolve(0);
  return invoke<number>("requeue_stopped").then((count) => {
    noteQueueChanged();
    return count;
  });
}

export function resolveBatch(batchId: string, action: "retry" | "discard"): Promise<void> {
  if (!inTauri()) {
    return Promise.reject(new Error("Sync Center actions run on the desktop register shell."));
  }
  return invoke("resolve_batch", { batchId, action });
}

export function rejectedCount(): Promise<number> {
  return invoke<number>("rejected_count");
}

export function conflictCount(): Promise<number> {
  return invoke<number>("conflict_count");
}

export function fetchBusinessCurrency(): Promise<CurrencySnapshot> {
  return shareInflight(inflight.currency, () => invoke<CurrencySnapshot>("business_currency"));
}

/** Cached settings already stored on this till. Does not call the API. */
export function fetchCachedBusinessCurrency(): Promise<CurrencySnapshot> {
  if (!inTauri()) {
    return Promise.resolve({
      currency: null,
      tax: null,
      profile: null,
      receipt: null,
      source: "seed",
      message: null,
    });
  }
  return invoke<CurrencySnapshot>("cached_business_currency");
}

export function cachedMenu(): Promise<unknown> {
  if (!inTauri()) return Promise.resolve({ groups: [], products: {} });
  return invoke("cached_menu");
}

export function saveReceiptLanguage(language: ReceiptLanguage): Promise<void> {
  return invoke("set_receipt_language", { language });
}

export interface LocalReturn {
  id: string;
  sale_id: string;
  batch_id: string;
  status: BatchStatus["status"];
  error: string | null;
  created_at: number;
  payload: ReturnUpsert;
}

export interface ReceiptLookup {
  source: "api" | "cache" | "register";
  receipt: Receipt | null;
  queued_sale: SaleUpsert | null;
  local_returns: LocalReturn[];
  message: string | null;
}

export function lookupReceiptViaShell(code: string): Promise<ReceiptLookup> {
  return invoke<ReceiptLookup>("lookup_receipt", { code });
}

export function approveReturn(username: string, pin: string): Promise<CashierProfile> {
  return invoke<CashierProfile>("approve_return", { username, pin });
}

/** A return confirmed on the server. Saved locally as already synced so the sale list updates without a push. */
export function recordRemoteReturn(notice: Record<string, unknown>): Promise<void> {
  if (!inTauri()) return Promise.resolve();
  return invoke("note_remote_return", { notice });
}

export function enqueueReturn(batchId: string, events: SyncEvent[]): Promise<void> {
  const queued = events.map((event) => ({ id: crypto.randomUUID(), ...event }));
  return invoke("enqueue_return", { batchId, events: queued });
}

export function recentReturns(limit = 20): Promise<LocalReturn[]> {
  return invoke<LocalReturn[]>("recent_returns", { limit });
}

/** Checkout overrides: "pos:price_override" for prices, "customers:manage" for credit limits. */
export function approveManager(username: string, pin: string, permission: string): Promise<CashierProfile> {
  return invoke<CashierProfile>("approve_manager", { username, pin, permission });
}

/** Cached customer row; balances include on-account sales still queued on this register. */
export type RegisterCustomer = Customer & { pending_on_account_cents?: number };

export interface CustomerSnapshot {
  customers: RegisterCustomer[];
  source: "api" | "cache";
  message: string | null;
}

export function refreshCustomers(): Promise<CustomerSnapshot> {
  return invoke<CustomerSnapshot>("refresh_customers");
}

export function searchCustomersLocal(query: string, limit = 20): Promise<RegisterCustomer[]> {
  return invoke<RegisterCustomer[]>("search_customers", { query, limit });
}

/** A customer added at the register: cached locally at once and queued for the server. */
export interface NewRegisterCustomer {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  customer_type: "RETAIL" | "WHOLESALE";
  company_name: string | null;
  trn_vat_number: string | null;
  price_tier: string;
  credit_limit_cents: number;
  payment_terms: string;
  at: string;
}

export function createCustomerLocal(input: NewRegisterCustomer): Promise<RegisterCustomer> {
  return invoke<RegisterCustomer>("create_customer", { input });
}

export interface PostedSettlement {
  entry_id: string;
  amount_cents: number;
  balance_after_cents: number;
  outstanding_cents: number;
  allocations: {
    invoice_uuid: string;
    invoice_number: string;
    applied_cents: number;
    remaining_cents: number;
    payment_status: string;
  }[];
  unapplied_cents: number;
  method: string;
  reference: string;
  note: string;
  occurred_at: string;
  duplicate: boolean;
}

export interface BalanceSettlementInput {
  entry_id: string;
  customer_id: string;
  amount_cents: number;
  method: "cash" | "card" | "transfer" | "qr";
  reference: string;
  note: string;
  invoice_ids: string[];
  occurred_at: string;
}

/** Writes the ledger settlement locally. Sync and printing happen after this resolves. */
export function settleCustomerBalance(input: BalanceSettlementInput): Promise<PostedSettlement> {
  return invoke<PostedSettlement>("settle_customer_balance", { input });
}

export function pendingCustomerSettlements(customerId: string): Promise<PostedSettlement[]> {
  return invoke<PostedSettlement[]>("pending_customer_settlements", { customerId });
}

export interface RegisterSerial {
  id: string;
  product_id: string;
  kind: "imei" | "serial";
  value: string;
}

export interface SerialRefresh {
  count: number;
  source: "api" | "cache";
  message: string | null;
}

export type SerialCheckStatus = "available" | "taken" | "other_product" | "unknown";

export interface SerialCheck {
  value: string;
  status: SerialCheckStatus;
  product_id: string | null;
  kind: "imei" | "serial" | null;
}

export function refreshSerials(): Promise<SerialRefresh> {
  return invoke<SerialRefresh>("refresh_serials");
}

export function availableSerialsLocal(productId: string, limit: number, exclude: string[]): Promise<RegisterSerial[]> {
  return invoke<RegisterSerial[]>("available_serials", { productId, limit, exclude });
}

export function countSerialsLocal(productId: string): Promise<number> {
  return invoke<number>("count_serials", { productId });
}

export function checkSerialsLocal(productId: string, values: string[]): Promise<SerialCheck[]> {
  return invoke<SerialCheck[]>("check_serials", { productId, values });
}

export function createQuoteViaShell(payload: QuoteUpsert): Promise<Quote> {
  return invoke<Quote>("create_quote", { payload });
}

export function openQuotePdfViaShell(quoteId: string, number: string): Promise<string> {
  return invoke<string>("open_quote_pdf", { quoteId, number });
}

/** Register-floor actions the checkout screen logs; logins and manager approvals are logged by the shell. */
export interface RegisterAuditInput {
  action_type: Extract<DesktopAuditActionType, "DRAWER_OPEN" | "CASH_DROP" | "ITEM_VOID">;
  action: string;
  target_entity: string;
  target_entity_id?: string | null;
  reason_notes?: string | null;
  old_values?: Record<string, unknown> | null;
  new_values?: Record<string, unknown> | null;
  details?: Record<string, unknown>;
}

export interface LocalAuditEvent {
  id: string;
  occurred_at: string;
  action_type: DesktopAuditActionType;
  action: string;
  user_name: string;
  reason_notes: string | null;
  details: Record<string, unknown> | null;
  status: "pending" | "synced" | "rejected";
  last_error: string | null;
}

export interface AuditQueueStatus {
  pending: number;
  rejected: number;
  last_error: string | null;
}

export function logAuditEvent(event: RegisterAuditInput): Promise<string> {
  return invoke<string>("log_audit_event", { event });
}

export function auditStatus(): Promise<AuditQueueStatus> {
  return invoke<AuditQueueStatus>("audit_status");
}

export function recentAuditEvents(limit = 20): Promise<LocalAuditEvent[]> {
  return invoke<LocalAuditEvent[]>("recent_audit_events", { limit });
}

export interface ScaleConfig {
  port: string;
  baud: number;
  protocol: "continuous" | "request";
}

export interface ScaleReading {
  grams: number;
  stable: boolean;
  raw: string;
}

export function scalePorts(): Promise<string[]> {
  return invoke<string[]>("scale_ports");
}

export function readScale(config: ScaleConfig): Promise<ScaleReading> {
  return invoke<ScaleReading>("read_scale", { config });
}

/** Native full-screen state of the main register window. */
export function readWindowFullscreen(): Promise<boolean> {
  return invoke<boolean>("window_fullscreen_state");
}

/** Enters or leaves native full-screen. The boolean is the window's state after the change. */
export function setWindowFullscreen(fullscreen: boolean): Promise<boolean> {
  return invoke<boolean>("window_set_fullscreen", { fullscreen });
}

/** Switches native full-screen and returns the window's state after the change. */
export function toggleWindowFullscreen(): Promise<boolean> {
  return invoke<boolean>("window_toggle_fullscreen");
}
