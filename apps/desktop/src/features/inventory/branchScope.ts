/** A store-bound sign-in uses that branch. Everyone else uses the register's activated branch. */
export function branchForReplenishment(boundStoreId: string | null | undefined, registerStoreId: string): string {
  const bound = boundStoreId?.trim() ?? "";
  if (bound !== "") return bound;
  return registerStoreId;
}
