import { Permission } from "@ai-pos/shared-types";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { CashierSession } from "../../lib/tauri";

vi.mock("../../lib/appVersion", () => ({
  useAppVersion: () => "0.1.5",
}));

vi.mock("../../lib/tauri", () => ({
  inTauri: () => false,
}));

vi.mock("./audit/auditApi", () => ({
  fetchAuditPage: vi.fn(() => Promise.resolve({ total: 0, limit: 8, offset: 0, rows: [] })),
}));

vi.mock("../../components/DataTable", async () => {
  const React = await import("react");
  return {
    DataTable: ({ "aria-label": label }: { "aria-label"?: string }) =>
      React.createElement("table", { "aria-label": label }),
  };
});

const session: CashierSession = {
  user: {
    id: "u-1",
    username: "ahsan",
    full_name: "Ahsan Mirza",
    store_id: null,
    role_name: "Owner",
    permissions: [Permission.PosAccess, Permission.PosRefund, Permission.AuditRead, Permission.SettingsManage],
  },
  mode: "online",
  unlocked_at: 1_765_123_200,
};

describe("SecuritySessionPanel", () => {
  it("renders session facts without inventing 2FA, expiry, or save controls", async () => {
    const { SecuritySessionPanel } = await import("./SecuritySessionPanel");
    const html = renderToStaticMarkup(
      <SecuritySessionPanel
        session={session}
        offline={false}
        activation={{
          activated: true,
          source: "activation",
          tenant_slug: "bayrut",
          tenant_name: "Bayrut",
          tenant_domain: "bayrut.example",
          tenant_url: "https://bayrut.example",
          store_id: "s-1",
          store_code: "bayrut",
          store_name: "Bayrut Cafe",
          register_id: "r-1",
          register_code: "R01",
          register_name: "Front",
          entitlement_code: "OFFLINE_READY",
          readiness: "READY",
        }}
        entitlementRevision={38}
        settingsUpdatedAt="2026-12-08T10:32:00.000Z"
        onNavigate={() => undefined}
      />,
    );

    expect(html).toContain("data-settings-security-session");
    expect(html).toContain("Ahsan Mirza");
    expect(html).toContain("Owner");
    expect(html).toContain("R01");
    expect(html).toContain("PIN unlock");
    expect(html).toContain("Business Pro (Authoritative)");
    expect(html).toContain("r38");
    expect(html).not.toContain("Save changes");
    expect(html).not.toContain("Discard changes");
    expect(html).not.toContain("Active Sessions");
    expect(html).not.toContain("Total Users");
    expect(html).not.toContain("2FA Enabled");
    expect(html).not.toContain("Require password change every");
  });

  it("states offline unlock honesty", async () => {
    const { SecuritySessionPanel } = await import("./SecuritySessionPanel");
    const html = renderToStaticMarkup(
      <SecuritySessionPanel
        session={{ ...session, mode: "offline" }}
        offline
        onNavigate={() => undefined}
      />,
    );
    expect(html).toContain("Offline");
    expect(html).toContain("cached PIN first");
    expect(html).not.toContain("Save changes");
  });
});
