import { ADJUSTMENT_NOTE_MIN_LENGTH } from "@ai-pos/shared-types";
import { control } from "../../ui";

const MAX = 500;

export function StockNoteField({
  value,
  onChange,
  error,
}: {
  value: string;
  onChange: (value: string) => void;
  error?: string;
}) {
  const length = value.trim().length;
  return (
    <div className="min-w-0">
      <label className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-200">
        Note <span className="text-primary">*</span>
      </label>
      <div className="relative">
        <textarea
          className={`${control} min-h-[6rem] resize-y py-2 ${error ? "border-red-400" : ""}`}
          value={value}
          maxLength={MAX}
          placeholder="Add a note…"
          aria-invalid={error ? true : undefined}
          onChange={(event) => onChange(event.target.value.slice(0, MAX))}
        />
        <p className="pointer-events-none absolute bottom-2 end-3 text-[0.6875rem] tabular-nums text-zinc-400">
          {value.length} / {MAX}
        </p>
      </div>
      <p className="mt-1 text-xs text-zinc-500">
        At least {ADJUSTMENT_NOTE_MIN_LENGTH} characters required for the audit trail
        {length > 0 ? ` · ${length} so far` : ""}.
      </p>
      {error ? (
        <p role="alert" className="mt-1 text-xs font-medium text-red-700 dark:text-red-300">
          {error}
        </p>
      ) : null}
    </div>
  );
}
