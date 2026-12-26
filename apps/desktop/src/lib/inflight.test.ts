import { describe, expect, it } from "vitest";
import { shareInflight, withinTtl } from "./inflight";

describe("in-flight share", () => {
  it("joins a second caller onto the same promise", async () => {
    const slot = { current: null as Promise<number> | null };
    let starts = 0;
    const run = () => {
      starts += 1;
      return new Promise<number>((resolve) => {
        setTimeout(() => resolve(starts), 20);
      });
    };
    const [first, second] = await Promise.all([shareInflight(slot, run), shareInflight(slot, run)]);
    expect(starts).toBe(1);
    expect(first).toBe(1);
    expect(second).toBe(1);
  });

  it("treats a recent success as still fresh", () => {
    expect(withinTtl(1_000, 30_000, 20_000)).toBe(true);
    expect(withinTtl(1_000, 30_000, 40_000)).toBe(false);
  });
});
