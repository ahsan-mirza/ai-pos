/**
 * Transfers have no separate approval queue.
 * Lifecycle is requested → in_transit → received (or cancelled).
 * This panel documents that boundary for the component checklist.
 */
export function TransferApprovalPanel() {
  return (
    <p className="text-xs text-zinc-500" data-transfers="approval">
      No separate approval step. Managers with inventory manage permission can ship, receive or cancel per status.
    </p>
  );
}
