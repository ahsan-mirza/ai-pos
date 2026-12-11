import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildExportPayload, exportPath, ExportDataPage } from "../restaurant/ExportDataPage";
import { settingsSection, visibleSettings } from "./settingsRoutes";

vi.mock("../../lib/retailClient", () => ({
  retailCall: vi.fn(() => Promise.reject(new Error("offline in test"))),
  RetailRequestError: class RetailRequestError extends Error {
    offline = true;
  },
}));

vi.mock("../../config/terminal", () => ({
  terminal: () => ({ activated: true, register_code: "R01" }),
}));

vi.mock("../../components/DataTable", async () => {
  const React = await import("react");
  return {
    DataTable: ({
      "aria-label": label,
      data,
    }: {
      "aria-label"?: string;
      data: unknown[];
    }) => React.createElement("table", { "aria-label": label }, React.createElement("tbody", null, `${data.length} rows`)),
  };
});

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
vi.stubGlobal("sessionStorage", storage);
vi.stubGlobal("window", {
  localStorage: storage,
  sessionStorage: storage,
  matchMedia: () => ({ matches: true }),
  URL: { createObjectURL: () => "blob:test", revokeObjectURL: () => undefined },
});

describe("Settings Export Data Screen 08", () => {
  beforeEach(() => {
    memory.clear();
  });

  it("keeps export on F&B profiles with reports permission", () => {
    expect(settingsSection("#/settings/export")).toBe("export");
    expect(settingsSection("#/settings/exports")).toBe("export");
    expect(visibleSettings("cafe", false, true).some((item) => item.id === "export")).toBe(true);
    expect(visibleSettings("cafe", false, false).some((item) => item.id === "export")).toBe(false);
    expect(visibleSettings("grocery", false, true).some((item) => item.id === "export")).toBe(false);
  });

  it("builds JSON export paths and payloads without Excel pretence", () => {
    expect(exportPath("sales", null)).toBe("/api/v1/sales?limit=200");
    expect(exportPath("sales", "branch-1")).toContain("branch_id=branch-1");
    expect(exportPath("customers", "branch-1")).toBe("/api/v1/customers?limit=200");
    const payload = buildExportPayload("sales", [{ id: "1" }], "branch test");
    expect(payload.format).toBe("json");
    expect(payload.completeness).toBe("authorized_api_page");
    expect(payload.record_count).toBe(1);
    expect(payload.module).toBe("sales");
  });

  it("renders compact export cards without inventing schedules or Excel", () => {
    const html = renderToStaticMarkup(
      <ExportDataPage storeId={null} canCustomers offline={false} settingsUpdatedAt="2026-12-08T10:00:00Z" />,
    );
    expect(html).toContain('data-settings-export-data');
    expect(html).toContain("Quick export");
    expect(html).toContain("Export configuration");
    expect(html).toContain("Data scope");
    expect(html).toContain("Scheduled exports");
    expect(html).toContain("Recent exports");
    expect(html).toContain("Synchronization &amp; ownership");
    expect(html).toContain("JSON (.json)");
    expect(html).toContain("Export now");
    expect(html).toContain("Scheduling is not supported");
    expect(html).toContain("xl:grid-cols-2");
    expect(html).not.toContain("Excel (.xlsx)");
    expect(html).not.toContain("Add Schedule");
    expect(html).not.toContain("Save changes");
    expect(html).not.toContain("Discard changes");
  });

  it("hides customer dataset when the sign-in cannot manage customers", () => {
    const html = renderToStaticMarkup(<ExportDataPage storeId={null} canCustomers={false} />);
    expect(html).toContain("Sales &amp; bills");
    expect(html).not.toContain('value="customers"');
    expect(html).toContain("Unavailable");
  });
});
