export function SaleChannelBadge({ channel }: { channel: string }) {
  const tone =
    channel === "Dine-In"
      ? "bg-orange-100 text-orange-800 dark:bg-orange-500/20 dark:text-orange-100"
      : channel === "Takeaway"
        ? "bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-100"
        : channel === "Delivery"
          ? "bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-100"
          : channel === "Wholesale"
            ? "bg-violet-100 text-violet-800 dark:bg-violet-500/20 dark:text-violet-100"
            : "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200";
  return (
    <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold ${tone}`}>
      {channel}
    </span>
  );
}
