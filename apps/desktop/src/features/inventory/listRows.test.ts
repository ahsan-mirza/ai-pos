import { describe, expect, it } from "vitest";
import { listRows } from "./api";

describe("listRows", () => {
  it("keeps a bare array", () => {
    expect(listRows([{ id: "a" }])).toEqual([{ id: "a" }]);
  });

  it("unwraps an offline page object", () => {
    expect(listRows({ rows: [{ id: "a" }], total: 1 } as { rows: { id: string }[] })).toEqual([{ id: "a" }]);
  });

  it("treats a non-list payload as empty", () => {
    expect(listRows({ total: 0 } as { rows?: { id: string }[] })).toEqual([]);
    expect(listRows(null)).toEqual([]);
  });
});
