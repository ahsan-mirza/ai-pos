import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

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
  checkAppUpdateStatus: vi.fn(),
  installAppUpdate: vi.fn(),
  connectivityStatus: vi.fn(),
  pendingCount: vi.fn(),
  probePrinter: vi.fn(),
  storageStats: vi.fn(),
}));

vi.mock("../../lib/appVersion", () => ({
  useAppVersion: () => "0.1.5",
}));

import { UpdatesPanel } from "./UpdatesPanel";

describe("UpdatesPanel Screen 21", () => {
  it("renders overview cards without inventing Install preferences that write nowhere", () => {
    const html = renderToStaticMarkup(<UpdatesPanel offline={false} />);
    expect(html).toContain("data-settings-updates");
    expect(html).toContain("Current version");
    expect(html).toContain("Check Now");
    expect(html).toContain("Automatic update check");
    expect(html).toContain("platform-managed");
    expect(html).not.toContain("Manage Subscription");
    expect(html).toContain("does not keep an installer history");
  });

  it("exposes Components and Release Notes tabs", () => {
    const html = renderToStaticMarkup(<UpdatesPanel />);
    expect(html).toContain("Overview");
    expect(html).toContain("Components");
    expect(html).toContain("Release Notes");
    expect(html).toContain("Update Policy");
  });
});
