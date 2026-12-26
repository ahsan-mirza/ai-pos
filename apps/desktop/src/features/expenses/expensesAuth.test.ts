import { describe, expect, it, vi } from "vitest";
import { RetailRequestError } from "../../lib/retailClient";
import { isSignedInRequired, retailProblem } from "../../lib/retailProblem";

vi.mock("../../lib/tauri", () => ({
  inTauri: () => true,
}));

describe("expenses signed-in local session", () => {
  it("does not turn a tokenless live 403 into the page error sentence", () => {
    const caught = new RetailRequestError(403, "forbidden", "This action requires a signed-in user.");
    expect(isSignedInRequired(caught)).toBe(true);
    expect(retailProblem(caught, "Could not load expenses.")).not.toContain("This action requires a signed-in user.");
  });
});
