/** Customer handed from Bill History to the credit statement. */
let pending: string | null = null;

export function queuePendingCustomer(id: string): void {
  pending = id;
}

export function pendingCustomerId(): string | null {
  return pending;
}

export function clearPendingCustomer(): void {
  pending = null;
}
