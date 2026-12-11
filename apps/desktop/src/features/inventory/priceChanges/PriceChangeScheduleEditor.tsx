import { AxizDatePicker } from "@ai-pos/ui";
import { Field, control } from "../ui";

export function PriceChangeScheduleEditor({
  value,
  onChange,
  error,
}: {
  value: string;
  onChange: (value: string) => void;
  error?: string | null;
}) {
  return (
    <Field label="Apply at" required error={error ?? undefined}>
      <AxizDatePicker
        aria-label="Apply at"
        className={control}
        withTime
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </Field>
  );
}

export function defaultPriceChangeRunAt(): string {
  const tomorrow = new Date(Date.now() + 24 * 3_600_000);
  tomorrow.setHours(6, 0, 0, 0);
  return new Date(tomorrow.getTime() - tomorrow.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}
