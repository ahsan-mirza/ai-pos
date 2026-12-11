import { Field, control } from "../../ui";

export function PriceListPriorityField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <Field
      label="Priority"
      required
      hint="Breaks ties between lists of the same kind. The lowest valid price still wins at checkout."
    >
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-300 text-lg dark:border-zinc-700"
          aria-label="Decrease priority"
          onClick={() => onChange(String((Number(value) || 0) - 1))}
        >
          −
        </button>
        <input
          className={`${control} text-center`}
          inputMode="numeric"
          value={value}
          onChange={(event) => onChange(event.target.value.replace(/[^\d-]/g, ""))}
        />
        <button
          type="button"
          className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-300 text-lg dark:border-zinc-700"
          aria-label="Increase priority"
          onClick={() => onChange(String((Number(value) || 0) + 1))}
        >
          +
        </button>
      </div>
    </Field>
  );
}
