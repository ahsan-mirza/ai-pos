import { beforeEach, describe, expect, it, vi } from "vitest";

const invoke = vi.fn();

vi.mock("../../lib/tauri", () => ({
  inTauri: () => true,
  enqueueBatch: vi.fn(),
}));

vi.mock("@tauri-apps/api/core", () => ({
  invoke: (...args: unknown[]) => invoke(...args),
}));

describe("orders local reads", () => {
  beforeEach(() => {
    invoke.mockReset();
  });

  it("returns an empty SQLite list without calling restaurant_request", async () => {
    invoke.mockImplementation(async (command: string) => {
      if (command === "local_open_orders") return [];
      throw new Error(`unexpected ${command}`);
    });
    const { ordersApi } = await import("./ordersClient");
    await expect(ordersApi.list("store-1")).resolves.toEqual([]);
    expect(invoke).toHaveBeenCalledWith("local_open_orders", { storeId: "store-1" });
    expect(invoke.mock.calls.some((call) => call[0] === "restaurant_request")).toBe(false);
  });

  it("paints the local floor without a dining GET", async () => {
    invoke.mockImplementation(async (command: string) => {
      if (command === "local_dining_floor") return { areas: [] };
      if (command === "list_table_sessions") return [];
      throw new Error(`unexpected ${command}`);
    });
    const { ordersApi } = await import("./ordersClient");
    const floor = await ordersApi.floor("store-1");
    expect(floor.areas).toEqual([]);
    expect(invoke.mock.calls.some((call) => call[0] === "restaurant_request")).toBe(false);
  });
});
