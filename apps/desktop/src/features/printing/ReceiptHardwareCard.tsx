import type { ReceiptLanguage } from "@ai-pos/shared-types";
import type { ReceiptDoc } from "@ai-pos/receipt";
import { ArrowLeftRight, Banknote, Printer, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import {
  RegisterSettingsActionBar,
  RegisterSettingsCard,
  RegisterSettingsErrorState,
  RegisterSettingsField,
  RegisterSettingsKeyValueList,
  RegisterSettingsOutlineButton,
  RegisterSettingsPageHeader,
  RegisterSettingsSecondaryButton,
  RegisterSettingsSelect,
  RegisterSettingsStatus,
  formatRegisterWhen,
} from "../settings/registerSettings";
import { syncBusinessCurrency, updateReceiptLanguage, useBusinessCurrency, useReceiptProfile } from "../checkout/currency";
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
import { pulseProfileReady } from "./drawerProfiles";
import { printExactReceipt } from "./print";
import {
  MISSING,
  OFFLINE,
  SPOOLER_ACCEPTED,
  UNSUPPORTED_METHOD,
  candidateMessage,
  canTestDrawerFromProbe,
  canTestPrintFromProbe,
} from "./printerSelection";
import { ReceiptPreviewPanel } from "./ReceiptPreviewPanel";
import { registerIdentity } from "./saleReceipt";
import { layoutWidth, paperLabel, settingsPreviewReceipt } from "./settingsPreview";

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
        setNotice("Receipt language saved and synced with Business Pro.");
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

  const configured = Boolean(probe?.configured);
  const printerError = missing
    ? MISSING
    : probe?.printerStatus === "offline"
      ? OFFLINE
      : probe?.compatibility === "unsupported"
        ? UNSUPPORTED_METHOD
        : probe?.lastError || null;
  const drawerError = probe?.lastKickError || (!canKick && kickReason ? kickReason : null);

  return (
    <div className="space-y-4" data-register-settings="printer-drawer">
      <RegisterSettingsPageHeader
        icon={Printer}
        title="Printer & Drawer"
        hint="Hardware stays on this register. Receipt branding is under Receipt layout."
        status={
          <RegisterSettingsStatus tone={configured ? "ok" : "warn"}>
            {configured ? "Configured" : "Not configured"}
          </RegisterSettingsStatus>
        }
        action={
          <button
            type="button"
            disabled
            title="Printer queue and paper width save immediately when changed"
            className="inline-flex h-11 min-h-[2.75rem] items-center rounded-xl bg-primary/40 px-4 text-sm font-semibold text-white"
          >
            Save
          </button>
        }
      />

      <div className="grid gap-4 xl:grid-cols-2">
        <RegisterSettingsCard>
          <h3 className="text-sm font-semibold text-zinc-900">Receipt printer</h3>
          <div className="mt-3">
            <RegisterSettingsKeyValueList
              columns={2}
              rows={[
                { label: "Device", value: selected?.driver || probe?.model || probe?.driver || "—" },
                { label: "Windows queue", value: probe?.configured ? probe.address || "—" : "Not configured" },
                { label: "Driver", value: selected?.driver || probe?.driver || "—" },
                { label: "Connection", value: probe?.configured ? selected?.connection || probe.connection || "—" : "—" },
                { label: "Port", value: selected?.port || probe?.port || "—" },
                { label: "Transport", value: selected?.printTransport || probe?.printTransport || "—" },
                { label: "Discovery", value: probe?.autoDiscover === false ? "Disabled" : "Enabled" },
                { label: "Last communication", value: formatRegisterWhen(probe?.lastOkAt || probe?.discoveredAt) },
                { label: "Last error", value: probe?.lastError || "—", hide: !probe?.lastError },
              ]}
            />
          </div>
          {printerError ? <RegisterSettingsErrorState>{printerError}</RegisterSettingsErrorState> : null}
          {!missing &&
          probe?.printerStatus !== "offline" &&
          (probe?.compatibility === "candidate" || probe?.printerStatus === "candidate") ? (
            <p role="status" className="mt-3 text-sm text-zinc-600">
              {candidateMessage({ name: probe.address, driver: probe.driver ?? selected?.driver ?? "" })}
            </p>
          ) : null}
          <RegisterSettingsActionBar>
            <RegisterSettingsSecondaryButton
              ariaLabel="Refresh devices"
              title="Refresh devices"
              onClick={() => void refresh()}
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Refresh devices
            </RegisterSettingsSecondaryButton>
            <RegisterSettingsSecondaryButton onClick={onChangePrinter}>
              <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
              Change printer
            </RegisterSettingsSecondaryButton>
            <RegisterSettingsOutlineButton onClick={() => void testPrint()} disabled={busy || !canPrint}>
              <Printer className="h-4 w-4" aria-hidden="true" />
              Test receipt
            </RegisterSettingsOutlineButton>
          </RegisterSettingsActionBar>
        </RegisterSettingsCard>

        <RegisterSettingsCard>
          <h3 className="text-sm font-semibold text-zinc-900">Cash drawer</h3>
          <div className="mt-3">
            <RegisterSettingsKeyValueList
              rows={[
                { label: "Connection", value: drawerConnectionLabel },
                {
                  label: "Verified",
                  value: canKick ? "Ready" : profileReady ? "Not confirmed" : "Not confirmed",
                },
                {
                  label: "Connector / pin",
                  value: stored?.drawer_pin === 1 ? "Pin 5" : stored?.drawer_pin === 0 ? "Pin 2" : "Not set",
                },
                { label: "Voltage", value: probe?.hostVoltage || stored?.host_voltage || "Not confirmed" },
                { label: "Support", value: kickSupported ? "Available" : "Not available" },
                { label: "Last kick", value: formatRegisterWhen(probe?.lastKickAttemptAt || probe?.lastKickOkAt) },
                { label: "Last error", value: probe?.lastKickError || "—", hide: !probe?.lastKickError },
              ]}
            />
          </div>
          {drawerError && !canKick ? (
            <p className="mt-3 text-sm text-zinc-500">{drawerError}</p>
          ) : null}
          {confirmKick && canKick ? (
            <div className="mt-3 rounded-xl bg-zinc-50 p-3">
              <p className="text-sm">Send one pulse to {probe?.address || "this printer"} on its DK port.</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmKick(false);
                    void testKick();
                  }}
                  className="inline-flex h-11 items-center rounded-xl bg-primary px-3 text-sm font-semibold text-white"
                >
                  Send one pulse
                </button>
                <RegisterSettingsSecondaryButton onClick={() => setConfirmKick(false)}>Cancel</RegisterSettingsSecondaryButton>
              </div>
            </div>
          ) : null}
          <RegisterSettingsActionBar>
            <RegisterSettingsSecondaryButton onClick={onChangePrinter}>Configure drawer</RegisterSettingsSecondaryButton>
            <RegisterSettingsOutlineButton
              onClick={() => setConfirmKick(true)}
              disabled={busy || !canKick}
              title={canKick ? "Send one drawer-kick pulse" : kickReason}
            >
              <Banknote className="h-4 w-4" aria-hidden="true" />
              Test drawer
            </RegisterSettingsOutlineButton>
          </RegisterSettingsActionBar>
        </RegisterSettingsCard>

        <RegisterSettingsCard>
          <h3 className="text-sm font-semibold text-zinc-900">Receipt customization</h3>
          <div className="mt-3 space-y-4">
            <RegisterSettingsField
              label="Receipt language"
              htmlFor="pos-receipt-language"
              hint={canManageReceiptLanguage ? null : "Requires settings:manage."}
            >
              <RegisterSettingsSelect
                id="pos-receipt-language"
                value={profile?.settings.language ?? "store"}
                disabled={!canManageReceiptLanguage || languageBusy}
                onChange={(value) => {
                  setPreviewKey((key) => key + 1);
                  void chooseReceiptLanguage(value as ReceiptLanguage);
                }}
                options={[
                  { value: "store", label: "Follow store preference" },
                  { value: "en", label: "English" },
                  { value: "ar", label: "Arabic" },
                ]}
              />
            </RegisterSettingsField>
            <div>
              <p className="text-sm font-medium text-zinc-800">Paper width</p>
              <div className="mt-1.5 flex flex-wrap gap-2" role="group" aria-label="Paper width">
                {([384, 512, 576] as const).map((dots) => (
                  <button
                    key={dots}
                    type="button"
                    aria-pressed={paperDots === dots}
                    onClick={() => void choosePaper(dots)}
                    className={`inline-flex h-11 min-h-[2.75rem] items-center rounded-full px-4 text-sm font-semibold ${
                      paperDots === dots ? "bg-primary text-white" : "border border-zinc-200 bg-white text-zinc-800"
                    }`}
                  >
                    {paperLabel(dots)}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </RegisterSettingsCard>

        <RegisterSettingsCard>
          <h3 className="text-sm font-semibold text-zinc-900">Receipt preview</h3>
          <p className="mt-1 text-xs text-zinc-500">Sample slip only — not a sale. Preview never prints or kicks the drawer.</p>
          <div className="mt-3 max-h-[22rem] overflow-auto rounded-xl bg-zinc-50 p-3">
            <ReceiptPreviewPanel key={previewKey} doc={previewDoc} width={paperDots} />
          </div>
        </RegisterSettingsCard>
      </div>

      {notice ? (
        <p role="status" className="rounded-xl bg-zinc-50 px-4 py-3 text-sm text-zinc-700">
          {notice}
        </p>
      ) : null}
    </div>
  );
}
