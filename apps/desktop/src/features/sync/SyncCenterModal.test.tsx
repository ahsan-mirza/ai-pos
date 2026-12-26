import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ConfirmProvider } from "../../components/ConfirmDialog";
import type { QueuedBatch } from "../../lib/tauri";
import type { CashierSession } from "../auth/session";
import { describeBatch, SyncCenterBatchRow, SyncCenterModal } from "./SyncCenterModal";

vi.mock("../../lib/tauri", () => ({
  inTauri: () => true,
  listBatches: vi.fn(),
  resolveBatch: vi.fn(),
  requeueStopped: vi.fn(),
}));

vi.mock("./autoReconnect", () => ({
  requestRegisterSync: vi.fn(),
  syncReportSnapshot: () => ({ message: "Synced." }),
}));

const session: CashierSession = {
  user: {
    id: "cashier-1",
    username: "cashier",
    full_name: "Cashier",
    store_id: "store-1",
    role_name: "Cashier",
    permissions: [],
  },
  mode: "offline",
  unlocked_at: 0,
};

const waiting: QueuedBatch = {
  batch_id: "batch-stock",
  status: "pending",
  entity_types: ["stock_adjustment"],
  event_count: 1,
  attempts: 3,
  last_error: "The server failed. Reference: adj-1",
  created_at: "2026-12-26T11:00:00Z",
  last_attempt_at: "2026-12-26T11:05:00Z",
  summary: "",
};

const stopped: QueuedBatch = {
  batch_id: "batch-order",
  status: "needs_attention",
  entity_types: ["open_order"],
  event_count: 1,
  attempts: 1,
  last_error: "The till cannot change it.",
  created_at: "2026-12-26T11:00:00Z",
  last_attempt_at: "2026-12-26T11:26:00Z",
  summary: "",
};

describe("sync center", () => {
  it("shows waiting and needs attention tabs", () => {
    const html = renderToStaticMarkup(
      <ConfirmProvider>
        <SyncCenterModal session={session} onClose={() => undefined} />
      </ConfirmProvider>,
    );
    expect(html).toContain("Needs attention");
    expect(html).toContain("Waiting");
    expect(html).toContain("Sync now");
  });

  it("labels waiting stock changes and offers Retry now on stopped orders", () => {
    expect(describeBatch(waiting)).toBe("Stock adjustment");
    expect(describeBatch(stopped)).toBe("Open order");

    const waitingHtml = renderToStaticMarkup(
      <ul>
        <SyncCenterBatchRow
          batch={waiting}
          busy={false}
          manager={false}
          onRetry={() => undefined}
          onDiscard={() => undefined}
        />
      </ul>,
    );
    expect(waitingHtml).toContain("Stock adjustment");
    expect(waitingHtml).toContain("3 failed attempts");
    expect(waitingHtml).toContain("Reference: adj-1");
    expect(waitingHtml).not.toContain("Retry now");

    const stoppedHtml = renderToStaticMarkup(
      <ul>
        <SyncCenterBatchRow
          batch={stopped}
          busy={false}
          manager={false}
          onRetry={() => undefined}
          onDiscard={() => undefined}
        />
      </ul>,
    );
    expect(stoppedHtml).toContain("Open order");
    expect(stoppedHtml).toContain("Retry now");
    expect(stoppedHtml).toContain("The till cannot change it.");
  });

  it("shows the real error on a queued table change that needs attention", () => {
    const html = renderToStaticMarkup(
      <ul>
        <SyncCenterBatchRow
          batch={{
            ...stopped,
            entity_types: ["dining_table"],
            last_error: "This action requires a signed-in user.",
          }}
          busy={false}
          manager={false}
          onRetry={() => undefined}
          onDiscard={() => undefined}
        />
      </ul>,
    );
    expect(html).toContain("Table");
    expect(html).toContain("This action requires a signed-in user.");
    expect(html).toContain("Retry now");
  });

  it("shows the server sentence when a table failure stored the raw API body", () => {
    const html = renderToStaticMarkup(
      <ul>
        <SyncCenterBatchRow
          batch={{
            ...stopped,
            entity_types: ["dining_table"],
            last_error:
              '{"error":{"code":"forbidden","message":"This action requires a signed-in user.","api":"PUT /api/v1/dining/tables/d1733f6f-ae2a-4aa9-9495-33139e865419"},"requestId":"7856c1283c884b9e8fc626e5ed0035"}',
          }}
          busy={false}
          manager={false}
          onRetry={() => undefined}
          onDiscard={() => undefined}
        />
      </ul>,
    );
    expect(html).toContain("This action requires a signed-in user.");
    expect(html).toContain("Reference: 7856c1283c884b9e8fc626e5ed0035");
    expect(html).not.toContain("{");
    expect(html).not.toContain('"error"');
    expect(html).not.toContain("/api/v1/dining/tables/");
  });
});
