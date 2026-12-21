import { Permission, type AuditLogPage, type AuditSummary } from "@ai-pos/shared-types";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const page: AuditLogPage = {
  total: 1,
  limit: 10,
  offset: 0,
  rows: [
    {
      id: "aud-1",
      occurred_at: "2026-12-08T10:32:00.000Z",
      created_at: "2026-12-08T10:32:01.000Z",
      user_id: "u-1",
      user_name: "Ahsan Mirza",
      user_role: "Owner",
      approver_id: null,
      approver_name: null,
      store_id: "s-1",
      store_code: "bayrut",
      store_name: "Bayrut",
      action_type: "UPDATE",
      action: "Updated password policy",
      target_entity: "settings",
      target_entity_id: "policy-1",
      reason_notes: "Min length: 6 -> 8",
      client_device: "desktop",
      ip_address: "192.168.1.24",
      changed_fields: ["min_length"],
      sensitive: false,
    },
  ],
};

const summary: AuditSummary = {
  since: "2026-12-02T00:00:00.000Z",
  total_actions: 12,
  sensitive_overrides: 2,
  active_staff_sessions: 1,
  session_window_minutes: 30,
  active_staff: [
    {
      user_id: "u-1",
      user_name: "Ahsan Mirza",
      user_role: "Owner",
      store_code: "bayrut",
      client_device: "desktop",
      last_login_at: "2026-12-08T10:00:00.000Z",
    },
  ],
  by_action_type: {
    UPDATE: 5,
    LOGIN_PIN: 4,
    REGISTER_SETTINGS: 1,
    PRICE_OVERRIDE: 2,
  },
};

vi.mock("./auditApi", async () => {
  const actual = await vi.importActual<typeof import("./auditApi")>("./auditApi");
  return {
    ...actual,
    useAuditTrailData: (_query: unknown, _since: string, _offset: number, _limit: number, _enabled: boolean, offline: boolean) => ({
      page: { state: "ready" as const, data: page, cached: offline },
      summary: { state: "ready" as const, data: summary, cached: offline },
      facets: {
        state: "ready" as const,
        data: {
          users: [{ id: "u-1", name: "Ahsan Mirza", role: "Owner" }],
          entities: ["settings"],
          action_types: ["UPDATE" as const],
        },
        cached: offline,
      },
      reload: vi.fn(),
      lastLoadedAt: "2026-12-08T10:32:00.000Z",
    }),
    useAuditEntry: () => null,
  };
});

vi.mock("../../../lib/tauri", () => ({
  inTauri: () => false,
  auditStatus: vi.fn(() => Promise.resolve({ pending: 0, rejected: 0, last_error: null })),
}));

vi.mock("../../../components/DataTable", async () => {
  const React = await import("react");
  return {
    DataTable: ({ "aria-label": label }: { "aria-label"?: string }) =>
      React.createElement("table", { "aria-label": label }),
    usePagination: () => ({
      page: 1,
      pageSize: 10,
      offset: 0,
      setPage: vi.fn(),
      setPageSize: vi.fn(),
    }),
  };
});

describe("AuditTrailPanel", () => {
  it("denies access without audit:read and never shows save controls", async () => {
    const { AuditTrailPanel } = await import("./AuditTrailPanel");
    const denied = renderToStaticMarkup(<AuditTrailPanel permissions={[]} offline={false} />);
    expect(denied).toContain("audit:read");
    expect(denied).not.toContain("Save changes");
    expect(denied).not.toContain("Discard changes");
  });

  it("renders metrics, export actions, and ownership without save controls", async () => {
    const { AuditTrailPanel } = await import("./AuditTrailPanel");
    const allowed = renderToStaticMarkup(
      <AuditTrailPanel
        permissions={[Permission.AuditRead]}
        offline={false}
        registerCode="R01"
        timezone="Asia/Dubai"
      />,
    );
    expect(allowed).toContain("Total Events");
    expect(allowed).toContain("12");
    expect(allowed).toContain('data-audit-metrics="row"');
    expect(allowed).toContain("w-max max-w-full");
    expect(allowed).toContain("Business Pro Authoritative");
    expect(allowed).toContain("Export CSV");
    expect(allowed).toContain("Export PDF");
    expect(allowed).toContain("Synced with Business Pro");
    expect(allowed).toContain("Ahsan Mirza");
    expect(allowed).not.toContain("Save changes");
    expect(allowed).not.toContain("Discard changes");
  });

  it("labels offline state and disables export", async () => {
    const { AuditTrailPanel } = await import("./AuditTrailPanel");
    const html = renderToStaticMarkup(
      <AuditTrailPanel permissions={[Permission.AuditRead]} offline />,
    );
    expect(html).toContain("Offline");
    expect(html).toMatch(/Export CSV[\s\S]*disabled|disabled[\s\S]*Export CSV/);
    expect(html).not.toContain("Save changes");
  });
});
