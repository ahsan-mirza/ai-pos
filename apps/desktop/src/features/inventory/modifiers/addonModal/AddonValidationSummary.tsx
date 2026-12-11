import type { ModifierFieldErrors } from "../modifierMetrics";

export function AddonValidationSummary({
  errors,
  onSelect,
}: {
  errors: ModifierFieldErrors;
  onSelect?: (fieldId: string) => void;
}) {
  const issues: { id: string; message: string }[] = [];
  if (errors.name) issues.push({ id: "addon-field-name", message: errors.name });
  if (errors.minSelect) issues.push({ id: "addon-field-min", message: errors.minSelect });
  if (errors.maxSelect) issues.push({ id: "addon-field-max", message: errors.maxSelect });
  if (errors.options) issues.push({ id: "addon-field-options", message: errors.options });
  if (errors.defaults) issues.push({ id: "addon-field-defaults", message: errors.defaults });
  if (errors.optionNames) {
    for (const [index, message] of Object.entries(errors.optionNames)) {
      issues.push({ id: `addon-option-name-${index}`, message });
    }
  }
  if (errors.optionPrices) {
    for (const [index, message] of Object.entries(errors.optionPrices)) {
      issues.push({ id: `addon-option-price-${index}`, message });
    }
  }
  if (issues.length === 0) return null;

  return (
    <div
      role="alert"
      className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-200"
      data-addon-modal="validation"
    >
      <p className="font-semibold">Fix these before saving</p>
      <ul className="mt-1 list-inside list-disc space-y-0.5">
        {issues.map((issue) => (
          <li key={`${issue.id}:${issue.message}`}>
            {onSelect ? (
              <button
                type="button"
                className="text-left underline-offset-2 hover:underline"
                onClick={() => onSelect(issue.id)}
              >
                {issue.message}
              </button>
            ) : (
              issue.message
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
