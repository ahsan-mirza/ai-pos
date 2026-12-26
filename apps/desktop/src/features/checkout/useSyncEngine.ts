import { useEffect, useState } from "react";
import { subscribeSyncActivity } from "../../lib/syncActivity";
import { inTauri, type SyncReport } from "../../lib/tauri";
import { subscribeSyncReport, syncReportSnapshot } from "../sync/autoReconnect";

const idle: SyncReport = {
  pending: 0,
  applied: 0,
  duplicates: 0,
  message: "Browser preview keeps the queue in memory. The Tauri shell persists it in SQLite.",
};

export function useSyncEngine(_pulse = 0) {
  void _pulse;
  const [report, setReport] = useState<SyncReport>(() => (inTauri() ? syncReportSnapshot() : idle));

  useEffect(() => {
    if (!inTauri()) return;
    return subscribeSyncReport(setReport);
  }, []);

  return { report, setReport, desktop: inTauri() };
}

/** Rejected batches stay out of the pending count. The header reads them from the local count store. */
export function useRejectedSyncCount(active: boolean, _pulse = 0) {
  void _pulse;
  const [failed, setFailed] = useState(0);
  useEffect(() => {
    if (!active) return;
    return subscribeSyncActivity((snapshot) => setFailed(snapshot.failed ?? 0));
  }, [active]);
  return failed;
}
