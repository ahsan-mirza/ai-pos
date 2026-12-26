/** Join an in-flight promise instead of starting a second copy of the same work. */
export function shareInflight<T>(slot: { current: Promise<T> | null }, run: () => Promise<T>): Promise<T> {
  if (slot.current) return slot.current;
  const pending = run().finally(() => {
    if (slot.current === pending) slot.current = null;
  });
  slot.current = pending;
  return pending;
}

export function withinTtl(lastOkAt: number, ttlMs: number, now = Date.now()): boolean {
  return lastOkAt > 0 && now - lastOkAt < ttlMs;
}
