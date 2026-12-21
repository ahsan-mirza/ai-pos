import { Paperclip } from "lucide-react";
import type { PreparedBill } from "../compressBill";
import { ExpenseAttachmentUploader } from "./ExpenseAttachmentUploader";
import { ExpenseFormSection } from "./ExpenseFormSection";
import { ExpenseReferenceField } from "./ExpenseReferenceField";

export function ExpenseReferenceSection({
  showReference,
  reference,
  bill,
  billError,
  onReference,
  onPickBill,
  onClearBill,
}: {
  showReference: boolean;
  reference: string;
  bill: PreparedBill | null;
  billError?: string;
  onReference: (value: string) => void;
  onPickBill: (file: File) => void;
  onClearBill: () => void;
}) {
  return (
    <ExpenseFormSection icon={Paperclip} title="Reference & Attachment">
      <div className={`grid gap-3 ${showReference ? "sm:grid-cols-2" : ""}`}>
        {showReference ? <ExpenseReferenceField value={reference} onChange={onReference} /> : null}
        <div className={showReference ? "" : "sm:col-span-2"}>
          <ExpenseAttachmentUploader bill={bill} error={billError} onPick={onPickBill} onClear={onClearBill} />
        </div>
      </div>
    </ExpenseFormSection>
  );
}
