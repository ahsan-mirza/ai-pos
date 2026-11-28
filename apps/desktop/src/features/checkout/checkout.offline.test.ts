import { describe, expect, it } from "vitest";
import { settleLocalSale, thrownMessage } from "./checkout";

describe("offline sale completion", () => {
  it("treats a pending local sale as complete without waiting for the server", () => {
    expect(settleLocalSale("pending")).toEqual({
      kind: "queued",
      message: "Saved on this register. It will sync when the server is reachable.",
    });
    expect(settleLocalSale(null)).toMatchObject({ kind: "queued" });
  });

  it("keeps a sale that the server rejected or could not reach", () => {
    const rejected = settleLocalSale("rejected", "The API rejected the sale.");
    expect(rejected.kind).toBe("queued");
    if (rejected.kind === "queued") expect(rejected.message).toMatch(/Sync will retry/);
    const offline = settleLocalSale("pending", "Not synced: Could not reach the server.");
    expect(offline.kind).toBe("queued");
  });

  it("shows a register refusal instead of a generic sale failure", () => {
    expect(thrownMessage("ALLOCATION NOT CONFIGURED. Connect to the server and request stock allocation.")).toMatch(
      /ALLOCATION NOT CONFIGURED/,
    );
    expect(thrownMessage(new Error("The sale must be booked to this terminal's branch (STORE_ID)."))).toMatch(/STORE_ID/);
    expect(thrownMessage({ message: "Unlock the register before charging." })).toMatch(/Unlock the register/);
    expect(thrownMessage(null)).toBe("Could not complete the sale.");
  });

  it("reports a sale that has already synced", () => {
    expect(settleLocalSale("synced")).toEqual({ kind: "recorded" });
  });
});
