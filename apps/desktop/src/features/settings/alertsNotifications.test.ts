import { Capability } from "@ai-pos/shared-types";
import { describe, expect, it } from "vitest";
import {
  CUSTOMER_MESSAGE_EVENTS,
  FORBIDDEN_INVENTED_ALERT_KEYS,
  alertFilterCounts,
  buildAlertEventRows,
  buildInventoryThresholdRow,
  filterAlertRows,
} from "./alertsNotifications";

describe("alertsNotifications", () => {
  it("only uses canonical customer message event keys", () => {
    const rows = buildAlertEventRows(new Set(Object.values(Capability)));
    const keys = rows.map((row) => row.id.replace(/^event-/, ""));
    expect(keys.every((key) => (CUSTOMER_MESSAGE_EVENTS as readonly string[]).includes(key))).toBe(true);
    for (const forbidden of FORBIDDEN_INVENTED_ALERT_KEYS) {
      expect(keys).not.toContain(forbidden);
      expect(rows.map((row) => row.label).join(" ").toLowerCase()).not.toContain(forbidden.split("_").join(" "));
    }
  });

  it("capability-gates repair and layaway events", () => {
    const bare = buildAlertEventRows(new Set());
    expect(bare.some((row) => row.id === "event-repair_ready")).toBe(false);
    expect(bare.some((row) => row.id === "event-layaway_reminder")).toBe(false);
    expect(bare.some((row) => row.id === "event-receipt")).toBe(true);

    const repaired = buildAlertEventRows(new Set([Capability.Repairs, Capability.QuotesLayaway]));
    expect(repaired.some((row) => row.id === "event-repair_ready")).toBe(true);
    expect(repaired.some((row) => row.id === "event-layaway_reminder")).toBe(true);
  });

  it("surfaces FEFO threshold only when the module is enabled", () => {
    expect(buildInventoryThresholdRow(new Set(), 14)).toBeNull();
    const row = buildInventoryThresholdRow(new Set([Capability.Fefo]), 7);
    expect(row?.statusLabel).toBe("7 days");
    expect(row?.filters).toContain("inventory");
  });

  it("filters and counts without inventing rows", () => {
    const rows = buildAlertEventRows(new Set([Capability.Repairs]));
    const counts = alertFilterCounts(rows);
    expect(counts.all).toBe(rows.length);
    expect(filterAlertRows(rows, "approvals", "").every((row) => row.filters.includes("approvals"))).toBe(true);
    expect(filterAlertRows(rows, "all", "does-not-exist")).toEqual([]);
  });
});
