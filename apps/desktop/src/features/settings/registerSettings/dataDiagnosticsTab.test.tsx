import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { CashierSession } from "../../../lib/tauri";
import {
  DataDiagnosticsPage,
  displayAvailableStorage,
  displayCacheBytes,
  displayMeasuredBytes,
} from "./DataDiagnosticsTab";

vi.mock("../settingsUi", async () => {
  const actual = await vi.importActual<typeof import("../settingsUi")>("../settingsUi");
  return {
    ...actual,
    SettingsConfirmationDialog: ({
      title,
      children,
    }: {
      title: string;
      children: import("react").ReactNode;
    }) => (
      <div role="dialog" aria-label={title}>
        {children}
      </div>
    ),
  };
});

const session = {
  user: {
    full_name: "Cashier",
    role_name: "Cashier",
    permissions: ["settings:manage"],
    store_id: "store-1",
  },
  mode: "online",
} as unknown as CashierSession;

describe("Data & Diagnostics display helpers", () => {
  it("distinguishes unavailable free space from measured sizes", () => {
    expect(displayAvailableStorage(0)).toBe("Not available");
    expect(displayAvailableStorage(null)).toBe("Not available");
    expect(displayAvailableStorage(2048)).toContain("KB");
    expect(displayMeasuredBytes(0)).toBe("0 B");
    expect(displayCacheBytes(0, true)).toBe("0 B");
    expect(displayCacheBytes(0, false)).toBe("Not available");
  });
});

describe("DataDiagnosticsPage", () => {
  it("renders aligned Local data and Diagnostics cards without redundant shell status", () => {
    const html = renderToStaticMarkup(
      <DataDiagnosticsPage
        storage={null}
        storageLoading={false}
        desktopOnly
        syncQueueBatches={0}
        version="0.1.6"
        settingsLoadError={null}
        session={session}
        onClearCache={async () => ({ removed: 0, message: "noop" })}
        onExport={async () => ({ path: "C:/tmp/register-diagnostics.json" })}
        onOpenSyncCenter={() => undefined}
      />,
    );
    expect(html).toContain("Local data &amp; storage");
    expect(html).toContain("Diagnostics");
    expect(html).toContain("Desktop register only");
    expect(html).toContain("Sync queue batches");
    expect(html).toContain("Clear Cache");
    expect(html).toContain("Export");
    expect(html).toContain("Open Sync Center");
    expect(html).toContain("v0.1.6");
    expect(html).toContain("settings:manage present");
    expect(html).toContain("No passwords, PIN hashes, tokens, or private keys");
    expect(html).not.toContain("Pending queue size");
    expect(html).not.toContain("Failed sync refs");
    expect(html).not.toContain("Online");
    expect(html).not.toContain("Offline session");
    expect(html).toContain('data-diagnostics-content-grid');
    expect(html).toContain('data-local-storage-card');
    expect(html).toContain('data-diagnostics-card');
  });

  it("shows measured storage values when stats are available", () => {
    const html = renderToStaticMarkup(
      <DataDiagnosticsPage
        storage={{
          databaseBytes: 1024 * 1024,
          databaseBudgetBytes: 10 * 1024 * 1024 * 1024,
          availableBytes: 5 * 1024 * 1024 * 1024,
          cacheBytes: 4096,
        }}
        storageLoading={false}
        desktopOnly={false}
        syncQueueBatches={3}
        version="0.1.6"
        settingsLoadError={null}
        session={session}
        onClearCache={async () => ({ removed: 1, message: "cleared" })}
        onExport={async () => ({ path: "/tmp/out.json" })}
        onOpenSyncCenter={() => undefined}
      />,
    );
    expect(html).toContain("SQLite");
    expect(html).toContain("3");
    expect(html).toContain("KB");
    expect(html).not.toContain("Not available");
  });
});
