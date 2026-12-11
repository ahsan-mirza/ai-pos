import { describe, expect, it } from "vitest";
import {
  PLATFORM_UPDATE_FACTS,
  buildComponentRows,
  canInstallFromReport,
  emptyHistoryHonesty,
  releaseNotesText,
  statusLabel,
  statusTone,
} from "./updatesSettings";
import type { UpdateCheckReport } from "../../lib/tauri";

describe("updatesSettings helpers", () => {
  it("maps check statuses without inventing channels", () => {
    expect(statusLabel("up_to_date")).toBe("Up to date");
    expect(statusLabel("available")).toBe("Update available");
    expect(statusLabel("offline")).toBe("Unavailable offline");
    expect(statusTone("up_to_date")).toBe("ok");
    expect(statusTone("available")).toBe("warn");
  });

  it("keeps platform preference facts informational and non-installing", () => {
    expect(PLATFORM_UPDATE_FACTS.find((row) => row.id === "auto-check")?.enabled).toBe(true);
    expect(PLATFORM_UPDATE_FACTS.find((row) => row.id === "background-download")?.enabled).toBe(false);
    expect(PLATFORM_UPDATE_FACTS.find((row) => row.id === "confirm-install")?.enabled).toBe(true);
  });

  it("does not invent release notes or history rows", () => {
    expect(releaseNotesText(null, "up_to_date")).toContain("No newer installer");
    expect(releaseNotesText(null, "offline")).toContain("does not invent");
    expect(releaseNotesText({ version: "0.1.6", notes: "Signed build", sha256: "abc", url: "/x" }, "available")).toBe("Signed build");
    expect(emptyHistoryHonesty()).toContain("does not keep an installer history");
  });

  it("marks components from probes instead of hardcoded health", () => {
    const rows = buildComponentRows({
      appVersion: "0.1.5",
      installedVersion: "0.1.5",
      sqliteOk: true,
      sqliteDetail: "ok",
      syncOk: false,
      syncDetail: "fail",
      printOk: null,
      printDetail: "not checked",
      apiOk: true,
      apiDetail: "online",
    });
    expect(rows.find((row) => row.id === "sqlite")?.health).toBe("ok");
    expect(rows.find((row) => row.id === "sync")?.health).toBe("warn");
    expect(rows.find((row) => row.id === "print")?.health).toBe("unknown");
    expect(rows.every((row) => row.version !== "v9.9.9")).toBe(true);
  });

  it("allows install only when an available feed update is present", () => {
    const available: UpdateCheckReport = {
      status: "available",
      currentVersion: "0.1.5",
      update: { version: "0.1.6", notes: null, sha256: "aa", url: "/api/download/installer/win" },
      message: "available",
      checkedAt: 1,
    };
    expect(canInstallFromReport(available, false)).toBe(true);
    expect(canInstallFromReport({ ...available, status: "up_to_date", update: null }, false)).toBe(false);
    expect(canInstallFromReport(available, true)).toBe(false);
  });
});
