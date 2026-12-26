import { describe, expect, it } from "vitest";
import { registerConnectionState, repeatedQueueNotice } from "./registerConnection";

const unknown = { known: false, up: false, message: "Checking the register API." };
const up = { known: true, up: true, message: "online" };
const down = { known: true, up: false, message: "offline" };

describe("register connection", () => {
  it("treats a reachable API as online after a cached unlock", () => {
    expect(registerConnectionState({ desktop: true, link: up, apiReachable: false }).online).toBe(true);
    expect(registerConnectionState({ desktop: true, link: unknown, apiReachable: true }).online).toBe(true);
  });

  it("does not show offline while the first desktop probe is still checking", () => {
    const state = registerConnectionState({ desktop: true, link: unknown, apiReachable: false });
    expect(state.checking).toBe(true);
    expect(state.offline).toBe(false);
    expect(state.online).toBe(false);
  });

  it("is offline only when the probe is known and down", () => {
    const state = registerConnectionState({ desktop: true, link: down, apiReachable: false });
    expect(state.offline).toBe(true);
    expect(state.online).toBe(false);
  });

  it("shows a soft notice only after repeated queue failures", () => {
    expect(repeatedQueueNotice([{ status: "pending", attempts: 1 }])).toBeNull();
    expect(repeatedQueueNotice([{ status: "pending", attempts: 2 }])).toContain("1 queued record");
    expect(repeatedQueueNotice([{ status: "pending", attempts: 2 }])).toContain("waiting to retry");
  });

  it("says a stopped record needs attention", () => {
    expect(repeatedQueueNotice([{ status: "needs_attention", attempts: 8 }])).toContain("needs attention");
  });

  it("does not treat a browser preview as checking", () => {
    const state = registerConnectionState({ desktop: false, link: unknown, apiReachable: false });
    expect(state.checking).toBe(false);
    expect(state.offline).toBe(true);
  });
});
