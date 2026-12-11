import type { LiveConnectionState } from "./helpers";

/** Maps transport open/close + sync errors into the connection pill without conflating internet status. */
export function connectionFromTransport(open: boolean, hadError: boolean): LiveConnectionState {
  if (open && !hadError) return "connected";
  if (open && hadError) return "sync_error";
  if (!open && hadError) return "offline";
  return "reconnecting";
}

/**
 * After a socket drop, force a full board snapshot (`since = null`) before accepting
 * incremental live frames so a stale local view cannot diverge from the server.
 */
export function shouldResetSinceOnReconnect(wasOpen: boolean, isOpen: boolean): boolean {
  return wasOpen === false && isOpen === true;
}
