import { describe, expect, it } from "vitest";
import { sanitizeIdempotencyKey } from "@ai-pos/shared-types";

const PATTERN = /^[A-Za-z0-9._:-]+$/;

describe("sanitizeIdempotencyKey", () => {
  it("replaces commas in an open-order fingerprint and keeps a sale key", () => {
    const order = "11111111-1111-4111-8111-111111111111";
    const first = "22222222-2222-4222-8222-222222222222";
    const second = "33333333-3333-4333-8333-333333333333";
    const key = sanitizeIdempotencyKey(`open_order-${order}-${first},${second}`);
    expect(key).toMatch(PATTERN);
    expect(key.length).toBeGreaterThanOrEqual(8);
    expect(key.length).toBeLessThanOrEqual(128);
    expect(key).not.toContain(",");
    expect(sanitizeIdempotencyKey("sale-stuck")).toBe("sale-stuck");
    expect(sanitizeIdempotencyKey("sale-1")).toBe("sale-1");
    expect(sanitizeIdempotencyKey("")).toMatch(PATTERN);
    expect(sanitizeIdempotencyKey("x".repeat(200))).toMatch(PATTERN);
  });
});
