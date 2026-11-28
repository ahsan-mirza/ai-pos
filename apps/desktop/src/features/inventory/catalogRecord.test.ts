import { describe, expect, it } from "vitest";
import { catalogNameError, codeFromName } from "./catalogRecord";

describe("catalog records", () => {
  it("builds the same code the portal generates from a name", () => {
    expect(codeFromName("Cold drinks")).toBe("COLD-DRINKS");
    expect(codeFromName("Coca-Cola")).toBe("COCA-COLA");
  });

  it("rejects a name shorter than two characters", () => {
    expect(catalogNameError(" ")).toBe("Names need at least 2 characters.");
    expect(catalogNameError("Daal")).toBeNull();
  });
});
