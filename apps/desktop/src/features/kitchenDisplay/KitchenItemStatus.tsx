export function KitchenItemStatus({
  ready,
  voided,
}: {
  ready: boolean;
  voided: boolean;
}) {
  if (voided) {
    return (
      <span className="text-[0.6875rem] font-semibold uppercase tracking-wide text-zinc-400" data-kds="item-status">
        Cancelled
      </span>
    );
  }
  if (ready) {
    return (
      <span className="text-[0.6875rem] font-semibold uppercase tracking-wide text-emerald-600 dark:text-emerald-300" data-kds="item-status">
        Ready
      </span>
    );
  }
  return null;
}
