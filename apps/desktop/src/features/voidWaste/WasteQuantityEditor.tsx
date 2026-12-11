export function WasteQuantityEditor({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block text-sm font-medium text-zinc-800 dark:text-zinc-100">
      Quantity
      <input
        className="mt-1.5 h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm tabular-nums outline-none focus:border-primary focus:ring-2 focus:ring-primary/30 dark:border-zinc-700 dark:bg-zinc-900"
        inputMode="decimal"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}
