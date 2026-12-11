import { describe, expect, it } from "vitest";
import type { AuditSummary } from "@ai-pos/shared-types";
import {
  actionTypesForCategory,
  auditSeverity,
  metricCardsFromSummary,
  moduleLabel,
  scrubSecrets,
  severityFilterToQuery,
} from "./auditCategories";
import { initialFilters, toQuery } from "./auditApi";

describe("auditCategories", () => {
  it("maps summary buckets without fabricating missing summary", () => {
    expect(metricCardsFromSummary(null)).toEqual([]);
    const summary: AuditSummary = {
      since: "2026-12-01T00:00:00.000Z",
      total_actions: 100,
      sensitive_overrides: 12,
      active_staff_sessions: 2,
      session_window_minutes: 30,
      active_staff: [],
      by_action_type: {
        LOGIN_PIN: 40,
        CREATE: 20,
        UPDATE: 15,
        REGISTER_SETTINGS: 5,
        ROLE_CHANGE: 3,
        PRICE_OVERRIDE: 12,
      },
    };
    const cards = metricCardsFromSummary(summary);
    expect(cards.map((card) => card.id)).toEqual(["total", "user", "config", "data", "security"]);
    expect(cards.find((card) => card.id === "total")?.value).toBe(100);
    expect(cards.find((card) => card.id === "user")?.value).toBe(40);
    expect(cards.find((card) => card.id === "config")?.value).toBe(8);
    expect(cards.find((card) => card.id === "data")?.value).toBe(35);
    expect(cards.find((card) => card.id === "security")?.value).toBe(12);
  });

  it("maps severity from sensitive flag and action family", () => {
    expect(auditSeverity({ action_type: "UPDATE", sensitive: false })).toBe("info");
    expect(auditSeverity({ action_type: "UPDATE", sensitive: true })).toBe("high");
    expect(auditSeverity({ action_type: "ITEM_VOID", sensitive: false })).toBe("medium");
  });

  it("humanizes modules and scrubs secret keys", () => {
    expect(moduleLabel("settings.identity")).toBe("Settings Identity");
    expect(scrubSecrets({ password: "x", name: "A" })).toEqual({
      password: "[redacted]",
      name: "A",
    });
  });

  it("returns action types for category tabs", () => {
    expect(actionTypesForCategory("all")).toBeUndefined();
    expect(actionTypesForCategory("security")).toContain("PRICE_OVERRIDE");
    expect(severityFilterToQuery("high")).toEqual({ sensitive_only: true });
    expect(severityFilterToQuery("medium").action_type).toContain("ITEM_VOID");
  });
});

describe("toQuery", () => {
  it("applies category and severity to the audit query", () => {
    const security = toQuery({ ...initialFilters, category: "security" });
    expect(security.sensitive_only).toBe(true);

    const high = toQuery({ ...initialFilters, severity: "high" });
    expect(high.sensitive_only).toBe(true);

    const user = toQuery({ ...initialFilters, category: "user" });
    expect(user.action_type).toEqual(actionTypesForCategory("user"));

    const withModule = toQuery({
      ...initialFilters,
      module: "settings",
      userId: "u-1",
      search: "password",
    });
    expect(withModule.target_entity).toBe("settings");
    expect(withModule.user_id).toBe("u-1");
    expect(withModule.q).toBe("password");
  });

  it("prefers an explicit action over category buckets", () => {
    const query = toQuery({
      ...initialFilters,
      category: "data",
      actionType: "LOGIN_PIN",
    });
    expect(query.action_type).toEqual(["LOGIN_PIN"]);
  });
});
