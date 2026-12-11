import { Field, control } from "../../ui";

export function PriceListValidityEditor({
  from,
  to,
  onFrom,
  onTo,
}: {
  from: string;
  to: string;
  onFrom: (value: string) => void;
  onTo: (value: string) => void;
}) {
  return (
    <div className="space-y-3">
      <div>
        <p className="text-sm font-medium text-zinc-800 dark:text-zinc-100">Valid period</p>
        <p className="text-xs text-zinc-500">
          Date range only. Leave empty for a list that always applies. Recurring weekday schedules are not supported by
          the canonical API.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Valid from">
          <input className={control} type="datetime-local" value={from} onChange={(event) => onFrom(event.target.value)} />
        </Field>
        <Field label="Valid until">
          <input className={control} type="datetime-local" value={to} onChange={(event) => onTo(event.target.value)} />
        </Field>
      </div>
    </div>
  );
}
