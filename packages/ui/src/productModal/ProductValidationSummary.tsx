import { CircleAlert } from "lucide-react";

export interface ProductValidationIssue {
  id: string;
  sectionId: string;
  message: string;
}

/** Actionable list of validation errors that jump to the owning section. */
export function ProductValidationSummary({
  issues,
  onSelect,
}: {
  issues: readonly ProductValidationIssue[];
  onSelect: (sectionId: string, fieldId?: string) => void;
}) {
  if (issues.length === 0) return null;
  return (
    <div
      role="alert"
      data-product-modal="validation-summary"
      className="rounded-2xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200"
    >
      <p className="mb-1.5 flex items-center gap-1.5 font-semibold">
        <CircleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
        Fix {issues.length} issue{issues.length === 1 ? "" : "s"} before saving
      </p>
      <ul className="space-y-1">
        {issues.map((issue) => (
          <li key={issue.id}>
            <button
              type="button"
              className="text-left font-medium underline-offset-2 hover:underline"
              onClick={() => onSelect(issue.sectionId, issue.id)}
            >
              {issue.message}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
