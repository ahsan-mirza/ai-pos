import { describe, expect, it, vi } from "vitest";
import { RetailRequestError } from "./retailClient";
import { isSignedInRequired, LOCAL_COPY_NOTICE, retailProblem, syncCenterError } from "./retailProblem";

vi.mock("./tauri", () => ({
  inTauri: () => true,
}));

describe("false signed-in errors", () => {
  it("treats the API device-key sentence as a missing token, not a till lock", () => {
    const error = new RetailRequestError(403, "forbidden", "This action requires a signed-in user.");
    expect(isSignedInRequired(error)).toBe(true);
    expect(retailProblem(error, "Could not load expenses.")).toBe(LOCAL_COPY_NOTICE);
    expect(retailProblem(error, "Could not load expenses.")).not.toMatch(/signed-in user/i);
  });

  it("keeps a real permission denial", () => {
    const error = new RetailRequestError(403, "forbidden", "You do not have permission for this action.");
    expect(isSignedInRequired(error)).toBe(false);
    expect(retailProblem(error, "Denied.")).toBe("You do not have permission for this action.");
  });

  it("keeps the real queued error for Sync Center", () => {
    expect(syncCenterError("This action requires a signed-in user.")).toBe("This action requires a signed-in user.");
    expect(syncCenterError("The till cannot change it.")).toBe("The till cannot change it.");
    expect(syncCenterError("The server failed while processing this synchronization batch. Your original records are still waiting. Reference: sync-abc.")).toContain("Reference: sync-abc.");
  });

  it("shows the server sentence from a stored API error body", () => {
    const raw =
      '{"error":{"code":"forbidden","message":"This action requires a signed-in user.","api":"PUT /api/v1/dining/tables/d1733f6f-ae2a-4aa9-9495-33139e865419"},"requestId":"7856c1283c884b9e8fc626e5ed0035"}';
    expect(syncCenterError(raw)).toBe("This action requires a signed-in user. Reference: 7856c1283c884b9e8fc626e5ed0035");
    expect(syncCenterError(raw)).not.toContain("{");
    expect(syncCenterError(raw)).not.toContain('"error"');
    expect(syncCenterError('{"error":{"message":"Table is in use."},"request_id":"req-1"}')).toBe(
      "Table is in use. Reference: req-1",
    );
    expect(syncCenterError("{not-json")).toBe("The server refused this change.");
  });
});
