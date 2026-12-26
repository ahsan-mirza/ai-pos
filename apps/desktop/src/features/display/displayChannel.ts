import { env } from "../../config/env";
import { inTauri, readPreviewTerminal, terminalApiKey, terminalStatus } from "../../lib/tauri";

/** What the customer-facing screen shows. Sent from checkout on every cart change. */
export interface DisplayState {
  storeName: string;
  currency: string;
  lines: { name: string; quantity: number; totalCents: number }[];
  subtotalCents: number;
  taxCents: number;
  /** True when the tax shown is already inside the subtotal and the total. */
  vatIncluded?: boolean;
  totalCents: number;
  /**
   * Canonical open-order number (`Order.number` ≡ kitchen ticket number).
   * Shown so guests can match the waiting display / KDS board.
   */
  orderNumber?: number | null;
  /** Kitchen readiness label when the order was sent from a table or tab. */
  kitchenStatus?: string | null;
  /** Set while the customer should scan to pay. */
  qr: { payload: string; status: "PENDING" | "PAID" | "EXPIRED" | "CANCELLED"; amountCents: number } | null;
  /** Shown for a few seconds after a sale completes. */
  thanks: string | null;
  /** Neutral customer message, such as a cancellation. Never a staff note. */
  notice?: string | null;
}

const CHANNEL = "ai-pos-customer-display";
const EVENT = "customer-display";
let channel: BroadcastChannel | null = null;
let last: DisplayState | null = null;

function broadcast(): BroadcastChannel | null {
  if (typeof BroadcastChannel === "undefined") return null;
  channel ??= new BroadcastChannel(CHANNEL);
  return channel;
}

interface TerminalLink {
  token: string;
  terminalId: string;
  tenant: string | null;
}

/** The activated register. Cart sync is skipped until a register has its own terminal id. */
async function terminalLink(): Promise<TerminalLink | null> {
  try {
    if (inTauri()) {
      const status = await terminalStatus();
      if (!status.activated || !status.register_id) return null;
      const token = await terminalApiKey();
      if (!token) return null;
      return { token, terminalId: status.register_id, tenant: status.tenant_domain || env.tenantDomain };
    }
    const preview = readPreviewTerminal();
    if (!preview?.status.register_id || !preview.device_token) return null;
    return {
      token: preview.device_token,
      terminalId: preview.status.register_id,
      tenant: preview.status.tenant_domain || env.tenantDomain,
    };
  } catch {
    return null;
  }
}

function liveUrl(role: "pos" | "customer-display", link: TerminalLink): string {
  const base = env.apiBaseUrl.replace(/^http/, "ws");
  const tenant = link.tenant ? `&tenant=${encodeURIComponent(link.tenant)}` : "";
  return `${base}/api/v1/ws/live?role=${role}&terminal_id=${encodeURIComponent(link.terminalId)}${tenant}`;
}

function authFrame(role: "pos" | "customer-display", link: TerminalLink): string {
  return JSON.stringify({ type: "auth", token: link.token, role, terminal_id: link.terminalId });
}

let posSocket: WebSocket | null = null;
let posStarting: Promise<void> | null = null;
/** The server refused this register. Further dials would only repeat that refusal. */
let posRefused = false;

function serverRefused(event: CloseEvent, openedAt: number): boolean {
  if (event.code === 1001) return false;
  if (event.code === 1008) return true;
  // A socket the server drops immediately will not succeed on the next dial.
  return Date.now() - openedAt < 1500;
}

export interface SaleReturnNotice {
  eventId: string;
  invoice: string;
  returnId: string;
  raw: Record<string, unknown>;
}

const returnListeners = new Set<(event: SaleReturnNotice) => void>();
const seenReturns = new Set<string>();
let seenCatalogueSeq = 0;
let catalogueSocketOpens = 0;

function noteCatalogue(raw: unknown): void {
  if (raw === null || typeof raw !== "object") return;
  const event = raw as Record<string, unknown>;
  if (event.type !== "catalogue.changed") return;
  const seq = typeof event.seq === "number" ? event.seq : null;
  if (seq !== null) {
    if (seq <= seenCatalogueSeq) return;
    seenCatalogueSeq = seq;
  }
  void import("../sync/autoReconnect").then((sync) => sync.requestRegisterSync({ force: true }));
}

function noteReturn(raw: unknown): void {
  if (raw === null || typeof raw !== "object") return;
  const event = raw as Record<string, unknown>;
  if (event.type !== "pos.sale_return.processed") return;
  const eventId = typeof event.event_id === "string" ? event.event_id : "";
  if (eventId === "" || seenReturns.has(eventId)) return;
  seenReturns.add(eventId);
  const notice = {
    eventId,
    invoice: typeof event.original_invoice_number === "string" ? event.original_invoice_number : "",
    returnId: typeof event.return_id === "string" ? event.return_id : eventId,
    raw: event,
  };
  for (const listener of returnListeners) listener(notice);
}

/** Store-room return events. The socket stays up while at least one screen is listening. */
export function listenForSaleReturns(onEvent: (event: SaleReturnNotice) => void): () => void {
  returnListeners.add(onEvent);
  void ensurePosSocket();
  return () => {
    returnListeners.delete(onEvent);
  };
}

/** Register socket. It joins `terminal:{id}` and the store room, and relays the cart to `customer-display:{id}`. */
function ensurePosSocket(): Promise<void> {
  if (posRefused) return Promise.resolve();
  if (posSocket && posSocket.readyState !== WebSocket.CLOSED) return Promise.resolve();
  if (posStarting) return posStarting;
  posStarting = (async () => {
    const link = await terminalLink();
    if (!link) return;
    if (posSocket && posSocket.readyState !== WebSocket.CLOSED) return;
    const socket = new WebSocket(liveUrl("pos", link));
    const openedAt = Date.now();
    posSocket = socket;
    socket.onopen = () => {
      socket.send(authFrame("pos", link));
      if (last) socket.send(JSON.stringify({ type: "customer-display:cart", state: last }));
      catalogueSocketOpens += 1;
      // The first open is startup, which already loads the catalogue. A later open is a reconnect.
      if (catalogueSocketOpens > 1) {
        void import("../sync/autoReconnect").then((sync) => sync.requestRegisterSync({ force: true }));
      }
    };
    socket.onmessage = (message) => {
      try {
        const parsed: unknown = JSON.parse(String(message.data));
        noteReturn(parsed);
        noteCatalogue(parsed);
      } catch {
        // A bad frame does not close the socket.
      }
    };
    socket.onclose = (event) => {
      if (posSocket === socket) posSocket = null;
      if (serverRefused(event, openedAt)) {
        posRefused = true;
        return;
      }
      if (returnListeners.size > 0) window.setTimeout(() => void ensurePosSocket(), 2000);
    };
  })().finally(() => {
    posStarting = null;
  });
  return posStarting;
}

function publishRoom(state: DisplayState): void {
  if (posRefused) return;
  if (posSocket?.readyState === WebSocket.OPEN) {
    posSocket.send(JSON.stringify({ type: "customer-display:cart", state }));
    return;
  }
  void ensurePosSocket();
}

/** Customer-display socket for this register. Cart frames from any other terminal are never delivered. */
function subscribeRoom(onState: (state: DisplayState) => void): () => void {
  let socket: WebSocket | null = null;
  let stopped = false;
  let timer = 0;

  const open = async () => {
    if (stopped) return;
    const link = await terminalLink();
    if (!link || stopped) return;
    socket = new WebSocket(liveUrl("customer-display", link));
    const openedAt = Date.now();
    socket.onopen = () => {
      socket?.send(authFrame("customer-display", link));
    };
    socket.onmessage = (message) => {
      try {
        const event = JSON.parse(String(message.data)) as { type?: string; state?: DisplayState };
        if (event.type === "customer-display:cart" && event.state) onState(event.state);
      } catch {
        // A bad frame does not close the socket.
      }
    };
    socket.onclose = (event) => {
      if (stopped || serverRefused(event, openedAt)) return;
      timer = window.setTimeout(() => void open(), 2000);
    };
  };
  void open();
  return () => {
    stopped = true;
    window.clearTimeout(timer);
    socket?.close();
  };
}

/** Tauri windows talk through app events; browser tabs fall back to a BroadcastChannel. Both also use the terminal room. */
export function publishDisplay(state: DisplayState): void {
  last = state;
  publishRoom(state);
  if (inTauri()) {
    void import("@tauri-apps/api/event").then(({ emit }) => emit(EVENT, state)).catch(() => undefined);
    return;
  }
  broadcast()?.postMessage(state);
}

export function republishDisplay(): void {
  if (last) publishDisplay(last);
}

export function subscribeDisplay(onState: (state: DisplayState) => void): () => void {
  const stopRoom = subscribeRoom(onState);
  const stopLocal = subscribeLocal(onState);
  return () => {
    stopRoom();
    stopLocal();
  };
}

function subscribeLocal(onState: (state: DisplayState) => void): () => void {
  if (inTauri()) {
    let stop: (() => void) | null = null;
    void import("@tauri-apps/api/event").then(async ({ listen, emit }) => {
      stop = await listen<DisplayState>(EVENT, (event) => onState(event.payload));
      await emit("customer-display-ready", null);
    });
    return () => stop?.();
  }
  const listener = (event: MessageEvent<DisplayState | "ready">) => {
    if (event.data !== "ready") onState(event.data);
  };
  const local = broadcast();
  local?.addEventListener("message", listener);
  local?.postMessage("ready");
  return () => local?.removeEventListener("message", listener);
}

/** The checkout re-sends its current state when a display window (re)opens. */
export function onDisplayReady(callback: () => void): () => void {
  if (inTauri()) {
    let stop: (() => void) | null = null;
    void import("@tauri-apps/api/event").then(async ({ listen }) => {
      stop = await listen("customer-display-ready", () => callback());
    });
    return () => stop?.();
  }
  const listener = (event: MessageEvent) => {
    if (event.data === "ready") callback();
  };
  const local = broadcast();
  local?.addEventListener("message", listener);
  return () => local?.removeEventListener("message", listener);
}

export async function openDisplayWindow(): Promise<void> {
  const url = `${window.location.pathname}?display=1`;
  if (!inTauri()) {
    window.open(url, "ai-pos-customer-display", "popup,width=1024,height=640");
    return;
  }
  const { WebviewWindow } = await import("@tauri-apps/api/webviewWindow");
  const existing = await WebviewWindow.getByLabel("customer-display");
  if (existing) {
    await existing.setFocus();
    return;
  }
  new WebviewWindow("customer-display", { url: "index.html?display=1", title: "Customer display", width: 1024, height: 640 });
}
