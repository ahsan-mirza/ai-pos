import type { ModifierGroup } from "@ai-pos/shared-types";
import { Banner, Drawer, PrimaryButton, QuietButton } from "../ui";
import { ModifierAssignmentSummary } from "./ModifierItemAssignment";
import { assignedItemCount } from "./modifierMetrics";

export function ModifierDeleteDialog({
  group,
  productNames,
  online,
  busy,
  error,
  onClose,
  onConfirm,
}: {
  group: ModifierGroup;
  productNames: ReadonlyMap<string, string>;
  online: boolean;
  busy?: boolean;
  error?: string | null;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const linked = assignedItemCount(group);

  return (
    <Drawer
      title={`Delete ${group.name}?`}
      onClose={onClose}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <QuietButton onClick={onClose} disabled={busy}>
            Cancel
          </QuietButton>
          <PrimaryButton onClick={onConfirm} disabled={busy || !online}>
            {busy ? "Deleting…" : linked > 0 ? "Detach & delete" : "Delete"}
          </PrimaryButton>
        </div>
      }
    >
      <div className="space-y-4">
        {!online ? <Banner tone="info">Modifier changes need a live connection.</Banner> : null}
        {error ? <Banner tone="error">{error}</Banner> : null}
        <ModifierAssignmentSummary group={group} productNames={productNames} />
        <p className="text-sm text-zinc-600 dark:text-zinc-300">
          {linked > 0
            ? "Those product links will be removed first (?detach=true). Past sales keep the choices already printed."
            : "Past sales keep the choices already printed. No menu items or recipes are removed."}
        </p>
      </div>
    </Drawer>
  );
}
