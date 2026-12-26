import { Permission } from "@ai-pos/shared-types";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CashierSession } from "../auth/session";
const connection = { online: true, offline: false, checking: false, queueNotice: null as string | null };

vi.mock("./registerConnection", () => ({
  useRegisterConnection: () => connection,
  registerLooksOnline: (state: { offline: boolean }) => !state.offline,
}));

vi.mock("../../components/shell/RegisterShell", async () => {
  const React = await import("react");
  return {
    PageFrame: ({
      children,
      sync,
    }: {
      children: React.ReactNode;
      sync: { label: string; title?: string };
    }) =>
      React.createElement(
        "div",
        { "data-sync-label": sync.label, "data-sync-title": sync.title ?? "" },
        sync.label,
        sync.title ?? "",
        children,
      ),
  };
});

vi.mock("../../lib/tauri", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../lib/tauri")>();
  return {
    ...actual,
    inTauri: () => true,
    listLocalExpenses: async () => [],
    listBatches: async () => [],
  };
});

vi.mock("../../lib/retailClient", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../lib/retailClient")>();
  return {
    ...actual,
    retailCall: async () => [],
  };
});

vi.mock("../voidWaste/voidWasteApi", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../voidWaste/voidWasteApi")>();
  return {
    ...actual,
    loadCancellations: async () => ({
      created_orders: 0,
      fully_cancelled: 0,
      partially_cancelled: 0,
      full_cancellation_rate: 0,
      partial_cancellation_rate: 0,
      cancelled_value_cents: 0,
      customer_requested: 0,
      employee_initiated: 0,
      average_hours_to_cancel: 0,
      reasons: [],
      total: 0,
      rows: [],
    }),
    loadWasteMovements: async () => [],
  };
});

import { ExpensesPage } from "../expenses/ExpensesPage";
import { InventoryPage } from "../inventory/InventoryPage";
import { VoidWastePage } from "../voidWaste/VoidWastePage";

const session: CashierSession = {
  mode: "offline",
  unlocked_at: 1,
  user: {
    id: "u1",
    username: "cashier",
    full_name: "Cashier",
    store_id: "s1",
    role_name: "Manager",
    permissions: [
      Permission.ExpensesManage,
      Permission.PortalAccess,
      Permission.PortalInventoryManage,
      Permission.InventoryAdjustStock,
      Permission.PortalReportsRead,
    ],
  },
};

describe("offline banners follow the live register connection", () => {
  beforeEach(() => {
    connection.online = true;
    connection.offline = false;
    connection.checking = false;
  });

  it("hides Expenses offline copy after a cached unlock when the API is up", () => {
    const html = renderToStaticMarkup(<ExpensesPage session={session} />);
    expect(html).not.toContain("Pending changes will synchronize");
    expect(html).not.toContain("Expenses need a connection");
    expect(html).not.toContain("Offline");
  });

  it("hides Inventory offline copy after a cached unlock when the API is up", () => {
    const html = renderToStaticMarkup(<InventoryPage session={session} />);
    expect(html).not.toContain("Using local stock");
    expect(html).not.toContain("Local stock syncs in the background.");
    expect(html).not.toContain("Offline");
  });

  it("hides Void & Waste offline copy after a cached unlock when the API is up", () => {
    const html = renderToStaticMarkup(<VoidWastePage session={session} />);
    expect(html).not.toContain("Void &amp; waste stays closed until the connection returns.");
    expect(html).not.toContain("Void & waste stays closed until the connection returns.");
    expect(html).not.toContain("Offline");
  });

  it("still shows Expenses offline copy when the register is actually unreachable", () => {
    connection.online = false;
    connection.offline = true;
    const html = renderToStaticMarkup(<ExpensesPage session={session} />);
    expect(html).toContain("Pending changes will synchronize");
    expect(html).toContain("Pending Sync or Pending Review");
  });
});
