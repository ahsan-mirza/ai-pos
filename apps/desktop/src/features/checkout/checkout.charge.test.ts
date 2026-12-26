import { beforeEach, describe, expect, it, vi } from "vitest";

const enqueueBatch = vi.fn(async (batchId: string, events: unknown[]) => {
  void batchId;
  void events;
});
const flushSync = vi.fn(async () => ({ pending: 0, applied: 0, duplicates: 0, message: "ok" }));
const refreshProducts = vi.fn();
const bootstrapReadiness = vi.fn(async (ready: boolean, hold: boolean) => {
  void ready;
  void hold;
  return { entitlement_code: "VALID_PERMANENT_ENTITLEMENT" };
});
const batchStatus = vi.fn(async (batchId: string) => {
  void batchId;
  return { status: "pending", error: null };
});

vi.mock("../../lib/tauri", () => ({
  inTauri: () => true,
  enqueueBatch: (batchId: string, events: unknown[]) => enqueueBatch(batchId, events),
  flushSync: () => flushSync(),
  refreshProducts: () => refreshProducts(),
  bootstrapReadiness: (ready: boolean, hold: boolean) => bootstrapReadiness(ready, hold),
  batchStatus: (batchId: string) => batchStatus(batchId),
}));

vi.mock("./currency", () => ({
  syncBusinessCurrency: vi.fn(async () => "AED"),
}));

vi.mock("../sync/registerConnection", () => ({
  registerConnectionNow: () => ({ online: true, offline: false, checking: false }),
}));

vi.mock("../../lib/capabilities", () => ({
  capabilitiesAvailable: () => true,
  registerCapabilities: () => ({ enabled: new Set() }),
  subscriptionHold: () => null,
}));

vi.mock("../../config/terminal", () => ({
  terminal: () => ({ entitlement_code: "VALID_PERMANENT_ENTITLEMENT" }),
}));

describe("charge path", () => {
  beforeEach(() => {
    enqueueBatch.mockClear();
    flushSync.mockClear();
    refreshProducts.mockClear();
  });

  it("enqueues the sale without flushSync or refresh_products", async () => {
    const { submitCharge } = await import("./checkout");
    const outcome = await submitCharge({
      batchId: "batch-1",
      signature: "sig",
      events: [],
      enqueued: false,
    });
    expect(outcome.kind).toBe("queued");
    expect(enqueueBatch).toHaveBeenCalled();
    expect(flushSync).not.toHaveBeenCalled();
    expect(refreshProducts).not.toHaveBeenCalled();
  });
});
