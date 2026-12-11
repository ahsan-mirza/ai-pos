import type { PriceChange } from "@ai-pos/shared-types";
import { Ban, CheckCircle2, Eye } from "lucide-react";
import { RowActionsMenu } from "../../../components/DataTable";

export function PriceChangeActionsMenu({
  change,
  canManage,
  busy,
  onView,
  onApply,
  onCancel,
}: {
  change: PriceChange;
  canManage: boolean;
  busy: boolean;
  onView: () => void;
  onApply: () => void;
  onCancel: () => void;
}) {
  const scheduled = change.status === "SCHEDULED";
  return (
    <RowActionsMenu
      label={`Actions for ${change.name}`}
      actions={[
        {
          id: "view",
          label: "View details",
          icon: Eye,
          onSelect: onView,
        },
        {
          id: "apply",
          label: "Apply now",
          icon: CheckCircle2,
          hidden: !canManage || !scheduled,
          disabled: busy,
          onSelect: onApply,
        },
        {
          id: "cancel",
          label: "Cancel change",
          icon: Ban,
          hidden: !canManage || !scheduled,
          disabled: busy,
          tone: "danger",
          onSelect: onCancel,
        },
      ]}
    />
  );
}
