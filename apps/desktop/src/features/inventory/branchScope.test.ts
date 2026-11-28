import { describe, expect, it } from "vitest";
import { branchForReplenishment } from "./branchScope";

describe("replenishment branch", () => {
  it("keeps a sign-in that is tied to one branch", () => {
    expect(branchForReplenishment("branch-a", "register-b")).toBe("branch-a");
  });

  it("uses the register branch when the sign-in is not tied to a store", () => {
    expect(branchForReplenishment(null, "register-b")).toBe("register-b");
    expect(branchForReplenishment("  ", "register-b")).toBe("register-b");
  });
});
