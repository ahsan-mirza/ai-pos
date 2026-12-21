import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { CashierSession } from "../../lib/tauri";

vi.mock("@ai-pos/ui", async () => {
  const actual = await vi.importActual<typeof import("@ai-pos/ui")>("@ai-pos/ui");
  return {
    ...actual,
    AxizTabs: ({
      tabs,
      activeTab,
      ariaLabel,
    }: {
      tabs: { id: string; label: string }[];
      activeTab?: string;
      ariaLabel: string;
    }) => (
      <div role="tablist" aria-label={ariaLabel} data-active={activeTab}>
        {tabs.map((tab) => (
          <button key={tab.id} type="button" role="tab" aria-selected={tab.id === activeTab}>
            {tab.label}
          </button>
        ))}
      </div>
    ),
  };
});

vi.mock("../../lib/tauri", () => ({
  inTauri: () => false,
  connectivityStatus: vi.fn(),
  pendingCount: vi.fn(),
  rejectedCount: vi.fn(),
  conflictCount: vi.fn(),
  probePrinter: vi.fn(),
  flushSync: vi.fn(),
  storageStats: vi.fn(),
  clearDisposableCache: vi.fn(),
  exportRegisterDiagnostics: vi.fn(),
}));

vi.mock("../../lib/capabilities", () => ({
  useCapabilities: () => ({ profile: "cafe", enabled: new Set() }),
}));

vi.mock("../../lib/appVersion", () => ({
  useAppVersion: () => "0.1.5",
}));

vi.mock("../../config/terminal", () => ({
  terminal: () => ({ activated: true, register_code: "R01", tenant_name: "bayrut" }),
}));

vi.mock("../sync/autoReconnect", () => ({
  linkSnapshot: () => ({ known: true, up: false, message: "You're working offline." }),
  subscribeLink: () => () => undefined,
}));

vi.mock("../printing/ReceiptHardwareCard", () => ({
  ReceiptHardwareCard: () => <div data-testid="printer-card">Printer card</div>,
}));

vi.mock("../printing/PrinterSettingsModal", () => ({
  PrinterSettingsModal: () => null,
}));

vi.mock("./ScaleSettingsCard", () => ({
  ScaleSettingsCard: () => null,
}));

vi.mock("../sync/SyncCenterModal", () => ({
  SyncCenterModal: () => null,
}));

vi.mock("../printing/saleReceipt", () => ({
  sampleReceipt: () => ({}),
}));

import { ConnectivityOfflinePanel } from "./ConnectivityOfflinePanel";

const session = {
  user: {
    full_name: "Cashier",
    role_name: "Cashier",
    permissions: [],
    store_id: "store-1",
  },
  mode: "online",
} as unknown as CashierSession;

describe("ConnectivityOfflinePanel", () => {
  it("renders Connectivity tabs including Printer & Drawer", () => {
    const html = renderToStaticMarkup(
      <ConnectivityOfflinePanel
        cashier="Cashier"
        offline={false}
        registerStatus={{ tone: "offline", label: "Offline · Queue clear", title: "Local only" }}
        settingsLoadError={null}
        canConfigure
        canManageReceiptLanguage
        session={session}
        initialTab="overview"
      />,
    );
    expect(html).toContain("Overview");
    expect(html).toContain("Network");
    expect(html).toContain("Printer &amp; Drawer");
    expect(html).toContain("Offline Mode");
    expect(html).toContain("Synchronization");
    expect(html).toContain("Data &amp; Diagnostics");
    expect(html).toContain("Open Network");
    expect(html).toContain("Open Offline Mode");
  });

  it("opens the printer tab content from initialTab", () => {
    const html = renderToStaticMarkup(
      <ConnectivityOfflinePanel
        cashier="Cashier"
        offline={false}
        registerStatus={null}
        settingsLoadError={null}
        canConfigure
        canManageReceiptLanguage
        session={session}
        initialTab="printer"
      />,
    );
    expect(html).toContain("Printer card");
  });

  it("opens Data & Diagnostics as the aligned two-card layout", () => {
    const html = renderToStaticMarkup(
      <ConnectivityOfflinePanel
        cashier="Cashier"
        offline={false}
        registerStatus={null}
        settingsLoadError={null}
        canConfigure
        canManageReceiptLanguage
        session={session}
        initialTab="data"
      />,
    );
    expect(html).toContain("Local data &amp; storage");
    expect(html).toContain("Diagnostics");
    expect(html).toContain("Open Sync Center");
    expect(html).toContain('data-diagnostics-content-grid');
    expect(html).not.toContain("Pending queue size");
  });
});
