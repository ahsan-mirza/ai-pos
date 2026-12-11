/**
 * Statement delivery uses POST /api/v1/customers/statements/send.
 * Preview is the existing confirm dialog + queued/skipped toast — no PDF viewer on POS.
 */
export function CustomerStatementPreview({
  queued,
  skipped,
}: {
  queued?: number;
  skipped?: number;
}) {
  if (queued === undefined) return null;
  return (
    <p className="text-sm text-emerald-800 dark:text-emerald-200" data-customers="statement-preview">
      {queued} statements queued; {skipped ?? 0} accounts have no messaging consent.
    </p>
  );
}
