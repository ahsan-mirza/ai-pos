import { describe, expect, it } from "vitest";
import { reconnectPlan, workerIntervalMs } from "./autoReconnect";

describe("reconnect plan", () => {
  it("syncs as soon as the server answers and again on the interval", () => {
    expect(reconnectPlan({ wasUp: false, up: true, sinceFlushMs: 0, intervalMs: 30_000 })).toEqual({
      flush: true,
      restored: true,
    });
    expect(reconnectPlan({ wasUp: true, up: true, sinceFlushMs: 4_000, intervalMs: 30_000 })).toEqual({
      flush: false,
      restored: false,
    });
    expect(reconnectPlan({ wasUp: true, up: true, sinceFlushMs: 30_000, intervalMs: 30_000 })).toEqual({
      flush: true,
      restored: false,
    });
  });

  it("does not sync while the server is unreachable", () => {
    expect(reconnectPlan({ wasUp: true, up: false, sinceFlushMs: 60_000, intervalMs: 30_000 })).toEqual({
      flush: false,
      restored: false,
    });
  });

  it("clamps the worker interval to 30-60 seconds", () => {
    expect(workerIntervalMs(5_000)).toBe(30_000);
    expect(workerIntervalMs(15_000)).toBe(30_000);
    expect(workerIntervalMs(45_000)).toBe(45_000);
    expect(workerIntervalMs(90_000)).toBe(60_000);
  });
});
