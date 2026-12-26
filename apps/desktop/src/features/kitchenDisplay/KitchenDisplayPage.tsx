import {
  Capability,
  Permission,
  mergeBoard,
  type KitchenStation,
  type KitchenTicket,
} from "@ai-pos/shared-types";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PageFrame } from "../../components/shell/RegisterShell";
import { useShell, useShellPage } from "../../components/shell/ShellContext";
import { useCapabilities } from "../../lib/capabilities";
import type { CashierSession } from "../auth/session";
import { activeStore } from "../checkout/currency";
import { useRegisterConnection } from "../sync/registerConnection";
import { OrderRequestError } from "../orders/ordersClient";
import { KitchenDisplayHeader } from "./KitchenDisplayHeader";
import { KitchenDisplayToolbar } from "./KitchenDisplayToolbar";
import { KitchenOrderDetailsDrawer } from "./KitchenOrderDetailsDrawer";
import { KitchenOrderTypeFilter } from "./KitchenOrderTypeFilter";
import { KitchenOrderUpdateModal } from "./KitchenOrderUpdateModal";
import { advanceTicketStatus, markTicketItemReady } from "./KitchenOrderStatusSync";
import { connectionFromTransport } from "./KitchenReconnectManager";
import { KitchenStationSelector } from "./KitchenStationSelector";
import { KitchenSyncFooter } from "./KitchenSyncFooter";
import { KitchenWorkflowBoard } from "./KitchenWorkflowBoard";
import {
  amendedLineIds,
  channelCounts,
  chime,
  ticketMatchesChannel,
  ticketMatchesSearch,
  type LiveConnectionState,
  type OrderChannelFilter,
} from "./helpers";
import { kdsApi } from "./kdsApi";
import { listenForStation } from "./live";

const POLL_MS = 30_000;
const STATION_KEY = "axiz.kds.station";

function loadStationId(): string | null {
  try {
    return window.localStorage.getItem(STATION_KEY);
  } catch {
    return null;
  }
}

function saveStationId(id: string) {
  try {
    window.localStorage.setItem(STATION_KEY, id);
  } catch {
    // Local preference only.
  }
}

export function KitchenDisplayPage({ session }: { session: CashierSession }) {
  const { enabled, foodAndBeverage, profile } = useCapabilities();
  const { setRegisterStatus } = useShell();
  const register = useRegisterConnection();
  const store = activeStore();
  const storeId = store.id;
  const branchName = store.name;
  const canOperate = session.user.permissions.includes(Permission.KdsOperate);
  const canSettings = session.user.permissions.includes(Permission.SettingsManage);
  const kdsEnabled = foodAndBeverage && enabled.has(Capability.Kds) && profile !== "laundry";

  const [stations, setStations] = useState<KitchenStation[]>([]);
  const [stationId, setStationId] = useState<string | null>(loadStationId);
  const [tickets, setTickets] = useState<KitchenTicket[]>([]);
  const [warnMinutes, setWarnMinutes] = useState(8);
  const [lateMinutes, setLateMinutes] = useState(15);
  const [stationName, setStationName] = useState<string | null>(null);
  const [channel, setChannel] = useState<OrderChannelFilter>("ALL");
  const [search, setSearch] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [priorityOnly, setPriorityOnly] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [connection, setConnection] = useState<LiveConnectionState>("reconnecting");
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [busyIds, setBusyIds] = useState<Set<string>>(() => new Set());
  const [amendments, setAmendments] = useState<Map<string, Set<string>>>(() => new Map());
  const [detailsTicket, setDetailsTicket] = useState<KitchenTicket | null>(null);
  const [updateTicket, setUpdateTicket] = useState<KitchenTicket | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [unsupported, setUnsupported] = useState(false);

  const since = useRef<string | null>(null);
  const known = useRef(new Set<string>());
  const snapshots = useRef(new Map<string, KitchenTicket>());
  const previousTickets = useRef(new Map<string, KitchenTicket>());
  const sendStatus = useRef<(ticketId: string, status: KitchenTicket["status"] | "START") => boolean>(() => false);
  const liveOpen = useRef(false);
  const syncError = useRef(false);

  useShellPage(false, (message) => setError(message));

  useEffect(() => {
    const sync =
      connection === "connected"
        ? { tone: "live" as const, label: "Live", title: "Kitchen tickets sync with POS in real time." }
        : connection === "reconnecting"
          ? { tone: "pending" as const, label: "Reconnecting", title: "Reconnecting the kitchen live channel." }
          : register.offline
            ? { tone: "offline" as const, label: "Offline", title: "Live kitchen sync is unavailable." }
            : { tone: "pending" as const, label: "Kitchen link", title: "Kitchen tickets are not updating live." };
    setRegisterStatus(sync);
    return () => setRegisterStatus(null);
  }, [connection, register.offline, setRegisterStatus]);

  const replace = useCallback((ticket: KitchenTicket) => {
    setTickets((current) => mergeBoard(current, [ticket]));
  }, []);

  const rememberSnapshot = useCallback((ticket: KitchenTicket) => {
    snapshots.current.set(ticket.id, ticket);
  }, []);

  const clearSnapshot = useCallback((ticketId: string) => {
    snapshots.current.delete(ticketId);
  }, []);

  const restore = useCallback(
    (ticket: KitchenTicket) => {
      replace(ticket);
    },
    [replace],
  );

  const poll = useCallback(async () => {
    if (!stationId) return;
    try {
      const board = await kdsApi.board(stationId, since.current);
      since.current = board.server_time;
      setLastSyncedAt(board.server_time);
      setWarnMinutes(board.warn_minutes);
      setLateMinutes(board.late_minutes);
      setStationName(board.station.name);
      const fresh = board.tickets.filter((ticket) => !known.current.has(ticket.id));
      for (const ticket of board.tickets) {
        const prior = previousTickets.current.get(ticket.id);
        if (prior && ticket.updated_at !== prior.updated_at) {
          const changed = amendedLineIds(prior, ticket);
          if (changed.size > 0) {
            setAmendments((current) => new Map(current).set(ticket.id, changed));
          }
        }
        previousTickets.current.set(ticket.id, ticket);
        known.current.add(ticket.id);
      }
      if (since.current && fresh.some((ticket) => ticket.status === "NEW")) chime();
      setTickets((current) => mergeBoard(current, board.tickets));
      setError(null);
      syncError.current = false;
      setConnection(connectionFromTransport(liveOpen.current, false));
      setUnsupported(false);
    } catch (caught) {
      syncError.current = true;
      setConnection(connectionFromTransport(liveOpen.current, true));
      if (caught instanceof OrderRequestError && (caught.status === 403 || caught.status === 404)) {
        setUnsupported(true);
        setError(caught.message || "Kitchen display is not available for this branch.");
        return;
      }
      setError(caught instanceof Error ? caught.message : "Connection lost; retrying.");
    }
  }, [stationId]);

  useEffect(() => {
    if (!kdsEnabled) return;
    let cancelled = false;
    void kdsApi
      .stations(storeId)
      .then((rows) => {
        if (cancelled) return;
        const active = rows.filter((station) => station.is_active);
        setStations(active);
        setStationId((current) => {
          if (current && active.some((station) => station.id === current)) return current;
          const next = active.find((station) => station.is_default)?.id ?? active[0]?.id ?? null;
          if (next) saveStationId(next);
          return next;
        });
      })
      .catch((caught: unknown) => {
        if (cancelled) return;
        if (caught instanceof OrderRequestError && (caught.status === 403 || caught.status === 404)) {
          setUnsupported(true);
        }
        setError(caught instanceof Error ? caught.message : "Could not load kitchen stations.");
      });
    return () => {
      cancelled = true;
    };
  }, [kdsEnabled, storeId]);

  useEffect(() => {
    if (!stationId || !kdsEnabled) return;
    since.current = null;
    known.current = new Set();
    previousTickets.current = new Map();
    setTickets([]);
    setAmendments(new Map());
    void poll();
    const timer = window.setInterval(() => void poll(), POLL_MS);
    const clock = window.setInterval(() => setNow(Date.now()), 1000);
    const stationSocket = listenForStation(
      stationId,
      (event) => {
        if (event.type === "kitchen:status-rejected") {
          const previous = event.ticket_id ? snapshots.current.get(event.ticket_id) : undefined;
          if (event.ticket_id) snapshots.current.delete(event.ticket_id);
          if (previous) replace(previous);
          setError(event.message ?? "Could not update the ticket.");
          syncError.current = true;
          setConnection(connectionFromTransport(true, true));
          void poll();
          return;
        }
        const ticket = event.ticket;
        if (!ticket || ticket.station_id !== stationId) return;
        const prior = previousTickets.current.get(ticket.id);
        if (event.type === "kitchen:order-updated" && prior) {
          const changed = amendedLineIds(prior, ticket);
          if (changed.size > 0) setAmendments((current) => new Map(current).set(ticket.id, changed));
        }
        if (event.type === "kitchen:new-order" && ticket.status === "NEW" && !known.current.has(ticket.id)) chime();
        known.current.add(ticket.id);
        previousTickets.current.set(ticket.id, ticket);
        snapshots.current.delete(ticket.id);
        replace(ticket);
        setLastSyncedAt(ticket.updated_at);
        setError(null);
      },
      (open) => {
        const wasOpen = liveOpen.current;
        liveOpen.current = open;
        setConnection(connectionFromTransport(open, syncError.current));
        if (!wasOpen && open) {
          since.current = null;
          void poll();
        }
      },
    );
    sendStatus.current = stationSocket.sendStatus;
    return () => {
      stationSocket.stop();
      window.clearInterval(timer);
      window.clearInterval(clock);
    };
  }, [kdsEnabled, poll, replace, stationId]);

  const filtered = useMemo(() => {
    return tickets.filter((ticket) => {
      if (!ticketMatchesChannel(ticket, channel)) return false;
      if (!ticketMatchesSearch(ticket, search)) return false;
      if (priorityOnly) {
        const ageMs = now - Date.parse(ticket.fired_at);
        if (ageMs < warnMinutes * 60_000) return false;
      }
      return true;
    });
  }, [channel, now, priorityOnly, search, tickets, warnMinutes]);

  const counts = useMemo(() => channelCounts(tickets), [tickets]);

  const withBusy = useCallback(async (ticketId: string, work: () => Promise<void>) => {
    setBusyIds((current) => new Set(current).add(ticketId));
    try {
      await work();
    } finally {
      setBusyIds((current) => {
        const next = new Set(current);
        next.delete(ticketId);
        return next;
      });
    }
  }, []);

  const onAdvance = useCallback(
    (ticket: KitchenTicket) => {
      if (busyIds.has(ticket.id) || !canOperate) return;
      void withBusy(ticket.id, async () => {
        try {
          await advanceTicketStatus({
            ticket,
            sendStatus: (id, status) => sendStatus.current(id, status),
            applyOptimistic: replace,
            applyAuthoritative: replace,
            restore,
            rememberSnapshot,
            clearSnapshot,
          });
          setAmendments((current) => {
            const next = new Map(current);
            next.delete(ticket.id);
            return next;
          });
        } catch (caught) {
          setError(caught instanceof Error ? caught.message : "Could not update the ticket.");
          void poll();
        }
      });
    },
    [busyIds, canOperate, clearSnapshot, poll, rememberSnapshot, replace, restore, withBusy],
  );

  const onMarkItemReady = useCallback(
    (ticket: KitchenTicket, itemId: string) => {
      if (busyIds.has(ticket.id) || !canOperate) return;
      void withBusy(ticket.id, async () => {
        try {
          await markTicketItemReady({
            ticket,
            itemId,
            applyOptimistic: replace,
            applyAuthoritative: replace,
            restore,
            rememberSnapshot,
            clearSnapshot,
          });
        } catch (caught) {
          setError(caught instanceof Error ? caught.message : "Could not mark that item ready.");
          void poll();
        }
      });
    },
    [busyIds, canOperate, clearSnapshot, poll, rememberSnapshot, replace, restore, withBusy],
  );

  const onRecall = useCallback(
    (ticket: KitchenTicket) => {
      if (!canOperate || busyIds.has(ticket.id)) return;
      void withBusy(ticket.id, async () => {
        try {
          replace(await kdsApi.recall(ticket.id));
        } catch (caught) {
          setError(caught instanceof Error ? caught.message : "Could not recall the ticket.");
        }
      });
    },
    [busyIds, canOperate, replace, withBusy],
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    since.current = null;
    void poll().finally(() => setRefreshing(false));
  }, [poll]);

  const onFullscreen = useCallback(() => {
    const root = document.documentElement;
    if (!document.fullscreenElement) void root.requestFullscreen?.();
    else void document.exitFullscreen?.();
  }, []);

  const pageSync =
    connection === "connected"
      ? { tone: "live" as const, label: "Live", title: "Kitchen tickets sync with POS in real time." }
      : connection === "reconnecting"
        ? { tone: "pending" as const, label: "Reconnecting", title: "Reconnecting the kitchen live channel." }
        : register.offline
          ? { tone: "offline" as const, label: "Offline", title: "Live kitchen sync is unavailable." }
          : { tone: "pending" as const, label: "Kitchen link", title: "Kitchen tickets are not updating live." };

  if (!kdsEnabled || unsupported) {
    return (
      <PageFrame
        title="Kitchen Display (KDS)"
        sync={{ tone: "offline", label: "N/A", title: "Kitchen display is not enabled for this profile." }}
        drawer={null}
      >
        <div className="mx-auto flex max-w-xl flex-col gap-3 p-6" data-kds="unsupported">
          <h2 className="text-xl font-semibold text-zinc-900 dark:text-zinc-50">Kitchen Display not available</h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            This branch profile does not have an enabled kitchen / order-preparation workflow. Business Pro
            configuration controls KDS availability — there is no local business-type selector.
          </p>
        </div>
      </PageFrame>
    );
  }

  return (
    <PageFrame title="Kitchen Display (KDS)" sync={pageSync} drawer={null}>
      <div className="flex h-full min-h-0 flex-col gap-4 p-4 sm:p-5" data-kds="page">
        <KitchenDisplayHeader
          branchName={branchName}
          stationName={stationName}
          connection={connection}
          onRefresh={onRefresh}
          refreshing={refreshing}
          onFullscreen={onFullscreen}
          canSettings={canSettings}
          onSettings={canSettings ? () => window.location.assign("#settings") : undefined}
        />

        <KitchenOrderTypeFilter value={channel} counts={counts} onChange={setChannel} />

        <KitchenDisplayToolbar
          search={search}
          onSearchChange={setSearch}
          filtersOpen={filtersOpen}
          onFilters={() => setFiltersOpen((open) => !open)}
          stationSlot={
            <KitchenStationSelector
              stations={stations}
              value={stationId}
              onChange={(id) => {
                saveStationId(id);
                setStationId(id);
              }}
            />
          }
        />

        {filtersOpen ? (
          <div className="flex flex-wrap gap-2 rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-700 dark:bg-zinc-900">
            <button
              type="button"
              aria-pressed={priorityOnly}
              onClick={() => setPriorityOnly((value) => !value)}
              className={`inline-flex h-10 items-center rounded-full px-3 text-sm font-semibold ${
                priorityOnly
                  ? "bg-amber-500 text-white"
                  : "border border-zinc-200 text-zinc-700 dark:border-zinc-700 dark:text-zinc-200"
              }`}
            >
              Priority / overdue only
            </button>
          </div>
        ) : null}

        {error ? (
          <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-100" role="alert">
            {error}
          </p>
        ) : null}

        {!stationId ? (
          <p className="rounded-xl border border-dashed border-zinc-300 px-4 py-10 text-center text-sm text-zinc-500 dark:border-zinc-700">
            No kitchen stations yet. Add them in Business Pro under Inventory → Kitchen stations.
          </p>
        ) : (
          <div className="min-h-0 flex-1 overflow-auto">
            <KitchenWorkflowBoard
              tickets={filtered}
              now={now}
              warnMinutes={warnMinutes}
              lateMinutes={lateMinutes}
              amendments={amendments}
              busyIds={busyIds}
              canOperate={canOperate}
              onAdvance={onAdvance}
              onUpdate={setUpdateTicket}
              onDetails={setDetailsTicket}
              onRecall={onRecall}
              onMarkItemReady={onMarkItemReady}
            />
          </div>
        )}

        <KitchenSyncFooter connection={connection} lastSyncedAt={lastSyncedAt} />
      </div>

      <KitchenOrderDetailsDrawer
        ticket={detailsTicket}
        open={detailsTicket !== null}
        onClose={() => setDetailsTicket(null)}
      />
      <KitchenOrderUpdateModal
        ticket={updateTicket}
        open={updateTicket !== null}
        busy={updateTicket ? busyIds.has(updateTicket.id) : false}
        canOperate={canOperate}
        onClose={() => setUpdateTicket(null)}
        onMarkItemReady={(itemId) => {
          if (updateTicket) onMarkItemReady(updateTicket, itemId);
        }}
        onMarkOrderReady={() => {
          if (!updateTicket) return;
          onAdvance(updateTicket);
          setUpdateTicket(null);
        }}
      />
    </PageFrame>
  );
}
