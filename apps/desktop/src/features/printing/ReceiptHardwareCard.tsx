import { Printer } from "lucide-react";
import { useEffect, useState } from "react";
import type { ReceiptLanguage } from "@ai-pos/shared-types";
import { ui } from "../../components/shell/tokens";
import { retailCall } from "../../lib/retailClient";
import {
  inTauri,
  listWindowsPrinters,
  openCashDrawer,
  printerSettings,
  probePrinter,
  saveReceiptLanguage,
  savePrinterSettings,
  type InstalledPrinter,
  type PrinterProbe,
  type PrinterSettings,
} from "../../lib/tauri";
import { syncBusinessCurrency, updateReceiptLanguage, useBusinessCurrency, useReceiptProfile } from "../checkout/currency";
import { registerIdentity } from "./saleReceipt";
import { printExactReceipt } from "./print";
import { pulseProfileReady } from "./drawerProfiles";
import { MISSING, OFFLINE, SPOOLER_ACCEPTED, UNSUPPORTED_METHOD, candidateMessage, canTestDrawerFromProbe, canTestPrintFromProbe } from "./printerSelection";
import { ReceiptPreviewPanel } from "./ReceiptPreviewPanel";
import { layoutWidth, paperLabel, settingsPreviewReceipt } from "./settingsPreview";
import type { ReceiptDoc } from "@ai-pos/receipt";

function when(seconds: number | null | undefined): string {
  if (seconds == null || seconds <= 0) return "—";
  return new Date(seconds * 1000).toLocaleString();
}

export function ReceiptHardwareCard({
  sample: _sample,
  onChangePrinter,
  refreshToken = 0,
  initialProbe = null,
  initialQueues = [],
  initialPaperDots = 576,
  canConfigure = false,
  canManageReceiptLanguage = false,
}: {
  sample: ReceiptDoc;
  onChangePrinter: () => void;
  refreshToken?: number;
  initialProbe?: PrinterProbe | null;
  initialQueues?: InstalledPrinter[];
  initialPaperDots?: 384 | 512 | 576;
  canConfigure?: boolean;
  canManageReceiptLanguage?: boolean;
}) {
  const desktop = inTauri();
  const currency = useBusinessCurrency();
  const profile = useReceiptProfile();
  const [probe, setProbe] = useState<PrinterProbe | null>(initialProbe);
  const [queues, setQueues] = useState<InstalledPrinter[]>(initialQueues);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmKick, setConfirmKick] = useState(false);
  const [busy, setBusy] = useState(false);
  const [languageBusy, setLanguageBusy] = useState(false);
  const [paperDots, setPaperDots] = useState<384 | 512 | 576>(layoutWidth(initialPaperDots ?? 576));
  const [stored, setStored] = useState<PrinterSettings | null>(null);
  const [previewKey, setPreviewKey] = useState(0);
  void _sample;

  const refresh = async () => {
    if (!desktop) return;
    const [nextProbe, nextQueues] = await Promise.all([
      probePrinter().catch(() => null),
      listWindowsPrinters().catch(() => [] as InstalledPrinter[]),
    ]);
    setProbe(nextProbe);
    setQueues(nextQueues);
  };

  useEffect(() => {
    if (!desktop) return;
    void printerSettings()
      .then((loaded) => {
        setStored(loaded);
        if (loaded.paper_dots === 384 || loaded.paper_dots === 512 || loaded.paper_dots === 576) {
          setPaperDots(loaded.paper_dots);
        } else if (loaded.paper_dots === 544) {
          setPaperDots(512);
        }
      })
      .catch(() => undefined);
  }, [desktop, refreshToken]);

  useEffect(() => {
    void refresh();
    if (!desktop) return;
    let stopped = false;
    let stop = () => {};
    void import("@tauri-apps/api/event").then(async ({ listen }) => {
      const unlisten = await listen("printer-hardware-change", () => {
        if (!stopped) void refresh();
      });
      if (stopped) unlisten();
      else stop = unlisten;
    });
    return () => {
      stopped = true;
      stop();
    };
  }, [refreshToken]);

  const missing = probe?.printerStatus === "missing";
  const selected = queues.find((queue) => queue.name === probe?.address);
  const profileReady = pulseProfileReady({ drawer_profile: probe?.drawerProfile, host_voltage: probe?.hostVoltage });
  const kickSupported = canTestDrawerFromProbe(probe);
  const canKick = kickSupported;
  const canPrint = desktop && canTestPrintFromProbe(probe);
  const kickReason = !desktop
    ? "Test drawer kick is available on the desktop register."
    : !probe?.configured
      ? "Receipt printer not configured."
      : probe.compatibility === "unsupported"
        ? UNSUPPORTED_METHOD
        : !profileReady
          ? "Choose a cash drawer profile and confirm the printer drawer-port voltage. A command is not sent until both match."
        : probe.compatibility === "candidate" || probe.printerStatus === "candidate"
          ? "Drawer kick has not been verified for this printer. Receipt printing can still be tested."
        : missing
          ? MISSING
          : probe.printerStatus === "offline"
            ? OFFLINE
            : probe.printerStatus === "unavailable" || !probe.reachable
              ? "Receipt printer unavailable."
              : !kickSupported
                ? "Choose a drawer profile whose voltage matches this printer, and ESC/POS when the driver is not already verified. No pulse is sent until both match."
                : !probe.drawerKick
                  ? "Cash drawer kicks are turned off for this register."
                  : "";

  const choosePaper = async (dots: 384 | 512 | 576) => {
    const width = layoutWidth(dots);
    setPaperDots(width);
    setPreviewKey((key) => key + 1);
    if (!desktop || !canConfigure || !stored) return;
    try {
      const saved = await savePrinterSettings({ ...stored, paper_dots: width });
      setStored(saved);
      setNotice(`Paper width saved at ${paperLabel(width)}. The preview uses that layout. Nothing was printed.`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : String(error));
    }
  };

  const testRender = () => {
    setPreviewKey((key) => key + 1);
    setNotice("Receipt preview refreshed with the sample slip. Nothing was printed and the drawer was not kicked.");
  };

  const chooseReceiptLanguage = async (language: ReceiptLanguage) => {
    const previous = profile?.settings.language ?? "store";
    updateReceiptLanguage(language);
    setLanguageBusy(true);
    setNotice(null);
    try {
      if (desktop) {
        await saveReceiptLanguage(language);
        setNotice("Saved on this register. The change is queued to sync with Business Pro.");
        void syncBusinessCurrency();
      } else {
        await retailCall("PUT", "/api/v1/settings/receipt/language", { language });
        await syncBusinessCurrency();
        setNotice("Receipt language saved and synced with Business Pro. New receipts use this language.");
      }
    } catch (error) {
      updateReceiptLanguage(previous);
      setNotice(error instanceof Error ? error.message : String(error));
    } finally {
      setLanguageBusy(false);
    }
  };

  const previewDoc = settingsPreviewReceipt(registerIdentity(), currency);

  const testPrint = async () => {
    setBusy(true);
    if (desktop && canConfigure && stored && stored.paper_dots !== paperDots) {
      try {
        setStored(await savePrinterSettings({ ...stored, paper_dots: paperDots }));
      } catch (error) {
        setBusy(false);
        setNotice(error instanceof Error ? error.message : String(error));
        return;
      }
    }
    const outcome = await printExactReceipt(previewDoc, paperDots);
    setBusy(false);
    setNotice(outcome.printed ? outcome.message || SPOOLER_ACCEPTED : outcome.message || "The printer did not print.");
    await refresh();
  };

  const testKick = async () => {
    setBusy(true);
    try {
      await openCashDrawer();
      setNotice("Drawer kick command submitted. Open/closed state: Not reported.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
      await refresh();
    }
  };

  const drawerConnection = probe?.drawerConnection || stored?.drawer_connection || "printer";
  const drawerConnectionLabel =
    drawerConnection === "separate"
      ? "Independent controller"
      : drawerConnection === "none"
        ? "Disabled"
        : "Receipt printer DK port";

  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-4 sm:p-5 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Printer size={20} aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-lg font-semibold">Receipt Printer & Cash Drawer</h2>
            <p className="text-sm text-zinc-500">Printer and drawer settings are for this register. Receipt language is shared with Business Pro.</p>
          </div>
        </div>
        <button type="button" onClick={() => void refresh()} className={`h-11 px-5 ${ui.secondaryAction}`}>
          Refresh printer list
        </button>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(16rem,0.9fr)]">
        <div className="min-w-0 space-y-4">
          <div className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
            <label htmlFor="pos-receipt-language" className="block text-sm font-semibold">Receipt language</label>
            <p className="mt-1 text-xs text-zinc-500">Controls printed receipts and syncs with Business Pro. Preview language does not change this setting.</p>
            <select
              id="pos-receipt-language"
              value={profile?.settings.language ?? "store"}
              disabled={!canManageReceiptLanguage || languageBusy}
              onChange={(event) => {
                setPreviewKey((key) => key + 1);
                void chooseReceiptLanguage(event.target.value as ReceiptLanguage);
              }}
              className={`mt-3 h-11 w-full max-w-xl rounded-xl px-3 text-sm ${ui.input} disabled:cursor-not-allowed disabled:opacity-60`}
            >
              <option value="store">Follow store preference</option>
              <option value="en">English</option>
              <option value="ar">Arabic</option>
            </select>
            {!canManageReceiptLanguage ? <p className="mt-2 text-xs text-zinc-500">A user with settings permission can change this value.</p> : null}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-zinc-200 p-4 text-sm dark:border-zinc-800">
              <h3 className="font-semibold">Receipt printer</h3>
              <dl className="mt-3 space-y-2">
                <Row label="Status" value={probe ? statusLabel(probe) : desktop ? "Checking…" : "Desktop register only"} />
                <Row label="Device" value={selected?.driver || probe?.model || probe?.driver || "—"} />
                <Row label="Windows queue" value={probe?.configured ? probe.address || "—" : "Not configured"} />
                <Row label="Driver" value={selected?.driver || probe?.driver || "—"} />
                <Row label="Connection" value={probe?.configured ? selected?.connection || probe.connection || "—" : "—"} />
                <Row label="Port" value={selected?.port || probe?.port || "—"} />
                <Row label="Print transport" value={selected?.printTransport || probe?.printTransport || "—"} />
                <Row label="Automatic discovery" value={probe?.autoDiscover === false ? "Disabled" : "Enabled"} />
                <Row label="Last communication" value={when(probe?.lastOkAt || probe?.discoveredAt)} />
                <Row label="Last error" value={probe?.lastError || "—"} />
              </dl>
              {missing ? (
                <p role="alert" className="mt-3 text-sm font-medium text-red-600 dark:text-red-400">
                  {MISSING}
                </p>
              ) : null}
              {probe?.printerStatus === "offline" ? (
                <p role="alert" className="mt-3 text-sm font-medium text-red-600 dark:text-red-400">
                  {OFFLINE}
                </p>
              ) : null}
              {!missing && probe?.printerStatus !== "offline" && probe?.compatibility === "unsupported" ? (
                <p role="alert" className="mt-3 text-sm font-medium text-red-600 dark:text-red-400">
                  {UNSUPPORTED_METHOD}
                </p>
              ) : null}
              {!missing && probe?.printerStatus !== "offline" && (probe?.compatibility === "candidate" || probe?.printerStatus === "candidate") ? (
                <p role="status" className="mt-3 text-sm font-medium text-charcoal/70 dark:text-zinc-300">
                  {candidateMessage({ name: probe.address, driver: probe.driver ?? selected?.driver ?? "" })}
                </p>
              ) : null}
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" onClick={onChangePrinter} className={`h-11 px-4 ${ui.secondaryAction}`}>
                  Change printer
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-zinc-200 p-4 text-sm dark:border-zinc-800">
              <h3 className="font-semibold">Cash drawer</h3>
              <p className="mt-2 text-zinc-500">
                {drawerConnection === "separate"
                  ? "Independent drawer controllers require a verified profile before a pulse is sent. None are verified in this build."
                  : "The drawer is controlled through the receipt printer DK port when voltage and profile match."}
              </p>
              <dl className="mt-3 space-y-2">
                <Row label="Status" value={canKick ? "Control available" : kickReason || "Control unavailable"} />
                <Row label="Connected through" value={drawerConnection === "separate" ? stored?.drawer_controller_address || "Separate controller" : probe?.configured ? probe.address || "—" : "No receipt printer"} />
                <Row label="Connection" value={drawerConnectionLabel} />
                <Row label="Voltage" value={probe?.hostVoltage || stored?.host_voltage || "Not confirmed"} />
                <Row label="Connector / pin" value={stored?.drawer_pin === 1 ? "Pin 5" : stored?.drawer_pin === 0 ? "Pin 2" : "Not set"} />
                <Row label="Drawer-kick support" value={kickSupported ? "Available through selected path" : "Not available"} />
                <Row label="Last kick attempt" value={when(probe?.lastKickAttemptAt || probe?.lastKickOkAt)} />
                <Row label="Last error" value={probe?.lastKickError || "—"} />
                <Row label="Open/closed state" value="Not reported" />
              </dl>
              {confirmKick && canKick ? (
                <div className="mt-3 rounded-xl bg-zinc-50 p-3 dark:bg-zinc-800">
                  <p>Send one pulse to {probe?.address || "this printer"} on its DK port. Open/closed stays Not reported.</p>
                  <div className="mt-2 flex gap-2">
                    <button type="button" onClick={() => { setConfirmKick(false); void testKick(); }} className="box-border inline-flex h-11 items-center rounded-xl bg-primary px-3 text-sm font-semibold text-white">
                      Send one pulse
                    </button>
                    <button type="button" onClick={() => setConfirmKick(false)} className="box-border inline-flex h-11 items-center rounded-xl border border-zinc-300 px-3 text-sm font-semibold">
                      Cancel
                    </button>
                  </div>
                </div>
              ) : null}
              {!canKick ? <p className="mt-2 text-sm text-zinc-500">{kickReason}</p> : null}
            </div>
          </div>

          {queues.length > 0 ? (
            <ul className="space-y-1 text-sm text-zinc-600 dark:text-zinc-300">
              {queues.map((queue) => (
                <li key={queue.name}>
                  {queue.name} · {queue.driver || "Unknown driver"} · {queue.port || "Port not reported"} · {queue.statusLabel}
                  {queue.name === probe?.address ? " · selected" : ""}
                </li>
              ))}
            </ul>
          ) : null}
          {probe?.previousAddress && probe.previousAddress !== probe.address ? (
            <p className="text-sm text-zinc-500">Previous configured printer: {probe.previousAddress}</p>
          ) : null}
          <div className="flex flex-wrap gap-2" role="group" aria-label="Paper width">
            {([576, 512, 384] as const).map((dots) => (
              <button
                key={dots}
                type="button"
                aria-pressed={paperDots === dots}
                onClick={() => void choosePaper(dots)}
                className={`h-11 rounded-full px-4 text-sm font-semibold ${paperDots === dots ? "bg-primary text-white" : ui.secondaryAction}`}
              >
                {paperLabel(dots)}
              </button>
            ))}
          </div>
        </div>

        <aside className="min-w-0 space-y-3">
          <div className="rounded-xl border border-zinc-200 p-3 dark:border-zinc-800">
            <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Receipt preview</p>
            <p className="mt-1 text-xs text-zinc-500">Sample slip only. Settings page exclusive — never shown at checkout.</p>
            <div className="mt-3 max-h-[28rem] overflow-auto">
              <ReceiptPreviewPanel key={previewKey} doc={previewDoc} width={paperDots} />
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <button type="button" onClick={testRender} className={`h-11 px-4 ${ui.secondaryAction}`}>
              Test receipt rendering
            </button>
            <button type="button" onClick={() => void testPrint()} disabled={busy || !canPrint} className={`h-11 px-4 ${ui.secondaryAction}`}>
              Print test receipt
            </button>
            <button
              type="button"
              onClick={() => setConfirmKick(true)}
              disabled={busy || !canKick}
              title={canKick ? "Send one drawer-kick pulse" : kickReason}
              className="h-11 rounded-xl bg-primary px-4 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              Test drawer kick
            </button>
          </div>
        </aside>
      </div>

      {notice ? (
        <p role="status" className="mt-4 rounded-xl bg-zinc-50 px-4 py-3 text-sm dark:bg-zinc-800">
          {notice}
        </p>
      ) : null}
    </section>
  );
}

function statusLabel(probe: PrinterProbe): string {
  if (probe.printerStatus === "missing") return "Printer not found";
  if (probe.printerStatus === "offline") return "Printer offline";
  if (probe.printerStatus === "unavailable") return "Printer unavailable";
  if (probe.printerStatus === "ready") return "Connected";
  if (probe.printerStatus === "candidate") return "Candidate";
  if (probe.printerStatus === "not_configured") return "Not configured";
  return probe.reachError || "Unknown";
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-3">
      <dt className="w-36 shrink-0 text-zinc-500">{label}</dt>
      <dd className="min-w-0 flex-1 break-words">{value}</dd>
    </div>
  );
}
