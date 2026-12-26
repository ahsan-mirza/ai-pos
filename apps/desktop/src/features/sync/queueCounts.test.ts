import { describe, expect, it, vi } from "vitest";

vi.mock("../../lib/tauri", () => ({
  inTauri: () => true,
  pendingCount: async () => 2,
  rejectedCount: async () => 1,
  conflictCount: async () => 0,
  listBatches: async (status: string | null) =>
    status === "attention" ? [] : [{ status: "pending", attempts: 2 }],
  QUEUE_CHANGED_EVENT: "pos-queue-changed",
}));

describe("queue counts", () => {
  it("reads pending counts from SQLite and publishes the local notice", async () => {
    const { refreshQueueCounts, queueNoticeSnapshot } = await import("./queueCounts");
    await refreshQueueCounts();
    expect(queueNoticeSnapshot()).toContain("1 queued record");
  });
});
