import { Banner } from "../ui";

/**
 * Manual stock adjustments have no draft/approval workflow on the canonical API.
 * Approval/post states belong to stock counts (`/inventory/counts`). This panel documents that boundary.
 */
export function AdjustmentApprovalPanel({ visible = true }: { visible?: boolean }) {
  if (!visible) return null;
  return (
    <Banner tone="info">
      Manual adjustments post immediately when authorized. Pending or rejected approval states are not used on this path —
      a refused server write leaves on-hand stock unchanged.
    </Banner>
  );
}
