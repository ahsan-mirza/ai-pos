import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { shortcutsForProfile } from "./keyboardShortcuts";

vi.mock("../../hooks/useVirtualKeyboard", () => ({
  useVirtualKeyboard: () => ({
    status: { hasPhysicalKeyboard: true, connectionType: "wired", isTouchDevice: false },
    enabled: false,
    layout: null,
    toggle: vi.fn(),
    hide: vi.fn(),
    press: vi.fn(),
  }),
}));

vi.mock("../../lib/tauri", () => ({
  inTauri: () => false,
}));

vi.mock("../../components/DataTable", async () => {
  const React = await import("react");
  return {
    DataTable: ({ "aria-label": label }: { "aria-label"?: string }) =>
      React.createElement("table", { "aria-label": label }),
    usePagination: () => ({
      page: 1,
      pageSize: 8,
      offset: 0,
      setPage: vi.fn(),
      setPageSize: vi.fn(),
    }),
  };
});

describe("KeyboardShortcutsPanel", () => {
  it("renders register-local ownership without Save or custom editor", async () => {
    const { KeyboardShortcutsPanel } = await import("./KeyboardShortcutsPanel");
    const catalog = shortcutsForProfile("electronics_wholesale", false, false);
    const html = renderToStaticMarkup(
      <KeyboardShortcutsPanel
        profile="electronics_wholesale"
        foodAndBeverage={false}
        offline={false}
        onNavigate={() => undefined}
      />,
    );

    expect(html).toContain("data-settings-keyboard-shortcuts");
    expect(html).toContain("Not applicable");
    expect(html).toContain("Register-local");
    expect(html).toContain(String(catalog.length));
    expect(html).toContain("Custom shortcut editing is unavailable");
    expect(html).not.toContain("Save changes");
    expect(html).not.toContain("Discard changes");
    expect(html).not.toContain("Synced with Business Pro");
    expect(html).not.toContain("Active Shortcuts: 32");
  });

  it("keeps offline honesty and barcode facts", async () => {
    const { KeyboardShortcutsPanel } = await import("./KeyboardShortcutsPanel");
    const html = renderToStaticMarkup(
      <KeyboardShortcutsPanel profile="cafe" foodAndBeverage offline onNavigate={() => undefined} />,
    );
    expect(html).toContain("Offline");
    expect(html).toContain("Not applicable");
    expect(html).not.toContain("Save changes");
  });
});
