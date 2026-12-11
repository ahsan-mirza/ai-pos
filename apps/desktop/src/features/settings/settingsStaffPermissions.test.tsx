import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { settingsSection, visibleSettings } from "./settingsRoutes";

vi.mock("../../lib/tauri", () => ({
  inTauri: () => false,
  listRegisterStaff: vi.fn(),
  registerStaffSeats: vi.fn(),
  createRegisterStaff: vi.fn(),
  editRegisterStaff: vi.fn(),
  resetRegisterStaffPin: vi.fn(),
  disableRegisterStaff: vi.fn(),
  submitStaffProvisioning: vi.fn(),
}));

vi.mock("../../components/DataTable", async () => {
  const React = await import("react");
  return {
    DataTable: ({ "aria-label": label }: { "aria-label"?: string }) =>
      React.createElement("table", { "aria-label": label }),
    RowActionsMenu: () => null,
  };
});

import { StaffAccessPanel } from "./StaffAccessPanel";

const memory = new Map<string, string>();
const storage = {
  getItem: (key: string) => memory.get(key) ?? null,
  setItem: (key: string, value: string) => {
    memory.set(key, value);
  },
  removeItem: (key: string) => {
    memory.delete(key);
  },
  clear: () => memory.clear(),
  key: () => null,
  get length() {
    return memory.size;
  },
};

vi.stubGlobal("localStorage", storage);
vi.stubGlobal("window", {
  localStorage: storage,
  matchMedia: () => ({ matches: true }),
});

describe("Settings Staff & Permissions Screen 09", () => {
  beforeEach(() => {
    memory.clear();
  });

  it("keeps staff on the shared route for managers with users:create", () => {
    expect(settingsSection("#/settings/staff")).toBe("staff");
    expect(settingsSection("#/settings/roles")).toBe("staff");
    expect(visibleSettings("cafe", true, false).some((item) => item.id === "staff")).toBe(true);
    expect(visibleSettings("cafe", false, false).some((item) => item.id === "staff")).toBe(false);
  });

  it("renders compact staff cards matching Screen 09 without inventing writable policies", () => {
    const html = renderToStaticMarkup(
      <StaffAccessPanel actorRole="Store Manager" offline={false} settingsUpdatedAt="2026-12-08T14:32:00Z" />,
    );
    expect(html).toContain('data-settings-staff-permissions');
    expect(html).toContain("Staff");
    expect(html).toContain("Roles &amp; Permissions");
    expect(html).toContain("POS Access &amp; Registers");
    expect(html).toContain("Security &amp; Policies");
    expect(html).toContain("Synchronization &amp; Ownership");
    expect(html).toContain("Add Role");
    expect(html).toContain('title="Role creation stays in Business Pro"');
    expect(html).toContain("PIN policy");
    expect(html).toContain("Argon2id");
    expect(html).toContain("Not implemented on the register");
    expect(html).toContain("Selected Registers");
    expect(html).toContain("Business Pro (Authoritative)");
    expect(html).toContain("xl:grid-cols-2");
    expect(html).toContain("Open the AxizPOS window");
    expect(html).not.toContain("Save changes");
    expect(html).not.toContain("Discard changes");
    expect(html).not.toContain("Require password change every");
    expect(html).not.toContain("Open in Business Pro");
  });
});
