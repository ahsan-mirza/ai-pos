/**
 * Truthful sync affordance for the supplier modal.
 * Supplier create/update goes through live payables/inventory APIs — there is no
 * offline supplier draft queue (unlike expenses). Status here stays honest.
 */
export function SupplierSyncStatus({ online }: { online?: boolean }) {
  if (online === false) {
    return (
      <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/40 dark:text-amber-100">
        You are offline. Supplier create and edit need a connection to Business Pro — this form does not keep a local
        pending-sync draft.
      </p>
    );
  }
  return (
    <p className="text-[0.6875rem] text-zinc-500 dark:text-zinc-400">
      Saves write to the canonical Business Pro supplier record. Synced only after the server acknowledges the request.
    </p>
  );
}
