import { describe, expect, it } from "vitest";
import {
  REGISTER_PIN_LENGTH,
  REGISTER_PIN_LOCKOUT_MINUTES,
  REGISTER_PIN_MAX_ATTEMPTS,
  REGISTER_SESSION_HOURS,
  authMethodLabel,
  branchScopeLabel,
  formatUnlockAt,
  sensitivePermissionsHeld,
  sessionStatusLabel,
  summarizePermissions,
} from "./securitySession";

describe("securitySession helpers", () => {
  it("exposes fixed register PIN and session facts", () => {
    expect(REGISTER_PIN_LENGTH).toBe(4);
    expect(REGISTER_PIN_MAX_ATTEMPTS).toBe(5);
    expect(REGISTER_PIN_LOCKOUT_MINUTES).toBe(5);
    expect(REGISTER_SESSION_HOURS).toBe(24);
  });

  it("labels auth and branch scope honestly", () => {
    expect(authMethodLabel("online")).toContain("online");
    expect(authMethodLabel("offline")).toContain("offline");
    expect(sessionStatusLabel("offline")).toContain("no access token");
    expect(branchScopeLabel(null)).toBe("Business-wide");
    expect(branchScopeLabel("store-1")).toBe("Branch-scoped");
  });

  it("formats unlock timestamps", () => {
    expect(formatUnlockAt(0)).toBe("—");
    expect(formatUnlockAt(1_765_000_000)).toMatch(/\d{4}/);
  });

  it("summarizes permissions without inventing grants", () => {
    const groups = summarizePermissions(["pos:access", "pos:refund", "audit:read", "laundry:orders:view"]);
    expect(groups.some((group) => group.id === "pos" && group.count >= 2)).toBe(true);
    expect(groups.some((group) => group.id === "reports")).toBe(true);
    expect(groups.some((group) => group.id === "laundry")).toBe(true);
    expect(sensitivePermissionsHeld(["pos:refund", "pos:access"])).toEqual(["Refunds"]);
  });
});
