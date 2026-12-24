import {
  EMPTY_BRANDING,
  INK_THRESHOLD,
  PAPER_DOTS,
  prepareLogo,
  receiptTitle,
  renderReceipt,
  slipDefault,
  slipLanguage,
  type LogoMode,
  type ReceiptDoc,
  type SlipLanguage,
} from "@ai-pos/receipt";
import {
  lineTax,
  zatcaQr,
  type ReceiptLanguage,
  type ReceiptProfile,
  type ReceiptSettings,
  type Store,
} from "@ai-pos/shared-types";
import { useLocale } from "@ai-pos/ui";
import { Globe, ImagePlus, Receipt, Trash2 } from "lucide-react";
import { useEffect, useEffectEvent, useId, useRef, useState, type TextareaHTMLAttributes } from "react";
import { PosButton } from "../../components/shell/posControls";
import { RetailRequestError, retailCall } from "../../lib/retailClient";
import {
  activeStore,
  invoiceIdentity,
  syncBusinessCurrency,
  updateReceiptProfile,
  useBusinessCurrency,
  useReceiptProfile,
} from "../checkout/currency";
import {
  SettingsField,
  SettingsFormGrid,
  SettingsSaveBar,
  SettingsSection,
  SettingsSelect,
  SettingsStatus,
  SettingsTextInput,
} from "./settingsUi";

type Paper = keyof typeof PAPER_DOTS;

const PAPER_OPTIONS = [
  { value: "80mm" as const, label: "80 mm (standard)" },
  { value: "70mm" as const, label: "70 mm" },
  { value: "58mm" as const, label: "58 mm (compact)" },
];

const SAMPLE_LINES = [
  { name: "iPhone 16 Pro 256GB", detail: "IMEI 356789012345678", quantity: 1, unitCents: 449_900 },
  { name: "USB-C cable 1m", detail: null, quantity: 2, unitCents: 3_500 },
  { name: "كابل يو إس بي طويل للطباعة على الورق الحراري", detail: null, quantity: 1, unitCents: 1_500 },
];

function TextArea({
  label,
  hint,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; hint?: string }) {
  return (
    <label className="block min-w-0 text-sm">
      <span className="font-medium text-zinc-800">{label}</span>
      <textarea
        rows={3}
        {...props}
        className="mt-1.5 w-full resize-y rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:bg-zinc-50 disabled:text-zinc-500"
      />
      {hint ? <span className="mt-1 block text-xs text-zinc-500">{hint}</span> : null}
    </label>
  );
}

function tidy(form: ReceiptSettings): ReceiptSettings {
  const clean = (value: string | null) => (value?.trim() ? value.trim() : null);
  const language: ReceiptLanguage = form.language === "en" || form.language === "ar" ? form.language : "store";
  return {
    logo_png: form.logo_png,
    language,
    business_name: clean(form.business_name ?? null),
    business_name_ar: clean(form.business_name_ar ?? null),
    header_text: clean(form.header_text),
    header_text_ar: clean(form.header_text_ar),
    footer_text: clean(form.footer_text),
    footer_text_ar: clean(form.footer_text_ar),
    email: clean(form.email),
    website: clean(form.website),
  };
}

function mergeReceiptSettings(local: ReceiptSettings, base: ReceiptSettings, remote: ReceiptSettings): ReceiptSettings {
  const draft = tidy(local);
  const previous = tidy(base);
  const latest = tidy(remote);
  const merged = { ...latest } as Record<keyof ReceiptSettings, unknown>;
  for (const key of Object.keys(latest) as (keyof ReceiptSettings)[]) {
    if (JSON.stringify(draft[key]) !== JSON.stringify(previous[key])) merged[key] = draft[key];
  }
  return merged as ReceiptSettings;
}

function logoBytes(dataUrl: string): number {
  return Math.round(((dataUrl.length - dataUrl.indexOf(",") - 1) * 3) / 4);
}

function messageOf(caught: unknown, fallback: string): string {
  if (caught instanceof RetailRequestError) return caught.message;
  return caught instanceof Error ? caught.message : fallback;
}

interface PreviewIdentity {
  storeName: string;
  storeAddress: string | null;
  storePhone: string | null;
  legalName: string | null;
  legalNameAr: string | null;
  trn: string | null;
  taxAuthority: "fta" | "zatca";
  currency: string;
  ratePercentBps: number;
  pricesIncludeVat: boolean;
}

function sampleDoc(identity: PreviewIdentity, branding: ReceiptSettings): ReceiptDoc {
  const lines = SAMPLE_LINES.map((line) => {
    const tax = lineTax(line.unitCents, line.quantity, identity.ratePercentBps, identity.pricesIncludeVat);
    return { ...line, net: tax.net_cents, tax: tax.tax_cents, totalCents: tax.line_total_cents };
  });
  const subtotal = lines.reduce((sum, line) => sum + line.net, 0);
  const tax = lines.reduce((sum, line) => sum + line.tax, 0);
  const total = subtotal + tax;
  const issuedAt = new Date();
  const qr =
    identity.taxAuthority === "zatca" && identity.trn
      ? zatcaQr({
          sellerName: identity.legalName ?? identity.storeName,
          vatNumber: identity.trn,
          timestamp: `${issuedAt.toISOString().slice(0, 19)}Z`,
          totalCents: total,
          vatCents: tax,
        })
      : null;
  const language: SlipLanguage = branding.language === "ar" ? "ar" : "en";
  const customFooter = (language === "ar" ? branding.footer_text_ar : branding.footer_text)?.trim();
  return {
    ...receiptTitle(identity.trn, null, total, identity.taxAuthority),
    storeName: identity.storeName,
    storeAddress: identity.storeAddress,
    storePhone: identity.storePhone,
    legalName: identity.legalName,
    legalNameAr: identity.legalNameAr,
    trn: identity.trn,
    branding,
    number: "DT-01-R1-000123",
    issuedAt,
    cashier: "Sara",
    customer: "محمد أحمد",
    language,
    reference: null,
    lines: lines.map(({ name, detail, quantity, unitCents, totalCents }) => ({
      name,
      detail,
      quantity,
      unitCents,
      totalCents,
    })),
    subtotalCents: subtotal,
    taxCents: tax,
    totalCents: total,
    tenders: [{ label: "Cash", amountCents: total + (10_000 - (total % 10_000)) }],
    changeCents: 10_000 - (total % 10_000),
    currency: identity.currency,
    footer: customFooter ? "" : slipDefault("thankYou", language),
    qr,
  };
}

function ReceiptPreview({
  branding,
  country,
  doc,
  paper,
  onPaper,
  storeOptions,
  storeId,
  onStore,
  dirty,
}: {
  branding: ReceiptSettings;
  country: string | null;
  doc: PreviewIdentity;
  paper: Paper;
  onPaper: (paper: Paper) => void;
  storeOptions: { value: string; label: string }[];
  storeId: string;
  onStore: (storeId: string) => void;
  dirty: boolean;
}) {
  const { t } = useLocale();
  const resolved = slipLanguage(branding, country);
  const [preview, setPreview] = useState<SlipLanguage>(resolved);
  const [image, setImage] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const shown = { ...EMPTY_BRANDING, ...branding, language: preview };
  const key = JSON.stringify([shown, doc, paper]);

  useEffect(() => {
    setPreview(resolved);
  }, [resolved]);

  useEffect(() => {
    let live = true;
    const timer = window.setTimeout(() => {
      renderReceipt(sampleDoc(doc, shown), PAPER_DOTS[paper])
        .then((rendered) => {
          const ctx = rendered.canvas.getContext("2d")!;
          const pixels = ctx.getImageData(0, 0, rendered.width, rendered.height);
          const data = pixels.data;
          for (let offset = 0; offset < data.length; offset += 4) {
            const luminance =
              0.299 * (data[offset] ?? 255) + 0.587 * (data[offset + 1] ?? 255) + 0.114 * (data[offset + 2] ?? 255);
            const tone = luminance < INK_THRESHOLD ? 0 : 255;
            data[offset] = tone;
            data[offset + 1] = tone;
            data[offset + 2] = tone;
            data[offset + 3] = 255;
          }
          ctx.putImageData(pixels, 0, 0);
          if (live) {
            setImage(rendered.canvas.toDataURL("image/png"));
            setFailed(null);
          }
        })
        .catch((caught) => live && setFailed(messageOf(caught, "The preview could not be drawn.")));
    }, 150);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [key]);

  return (
    <aside className="rounded-xl border border-zinc-200 bg-zinc-50 p-4" aria-label="Receipt preview">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Live preview</p>
        <SettingsStatus tone={dirty ? "warn" : "ok"}>{dirty ? "Not saved" : "Saved"}</SettingsStatus>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <SettingsField label="Paper">
          <SettingsSelect value={paper} options={PAPER_OPTIONS} onChange={(value) => onPaper(value as Paper)} />
        </SettingsField>
        {storeOptions.length > 0 ? (
          <SettingsField label="Branch">
            <SettingsSelect value={storeId} options={storeOptions} onChange={onStore} />
          </SettingsField>
        ) : null}
        <div className="col-span-2">
          <SettingsField label={t("Preview language")} hint={t("Preview only. Saving uses the receipt language above.")}>
            <SettingsSelect
              value={preview}
              options={[
                { value: "en", label: t("English preview") },
                { value: "ar", label: t("Arabic preview") },
              ]}
              onChange={(value) => setPreview(value as SlipLanguage)}
            />
          </SettingsField>
        </div>
      </div>
      <div className="mt-4 flex justify-center">
        {image ? (
          <img
            src={image}
            alt="How the receipt prints"
            className="bg-white shadow-[0_8px_24px_rgba(0,0,0,0.12)] [image-rendering:pixelated]"
            style={{
              width: paper === "80mm" ? 288 : paper === "70mm" || paper === "72mm" ? 256 : 192,
              maxWidth: "100%",
              height: "auto",
              boxSizing: "border-box",
            }}
          />
        ) : (
          <p className="py-10 text-sm text-zinc-500">{failed ?? "Drawing…"}</p>
        )}
      </div>
      <p className="mt-3 text-center text-[11px] text-zinc-500">
        Sample sale, drawn dot for dot as the{" "}
        {paper === "80mm" ? "80" : paper === "70mm" || paper === "72mm" ? "70" : "58"} mm printer receives it.
      </p>
    </aside>
  );
}

export function ReceiptLayoutPanel({
  canManage,
  restrictedReason,
  offline,
  country,
  vatRegistered,
  pricesIncludeVat,
  standardRateBps,
  taxAuthority,
}: {
  canManage: boolean;
  restrictedReason: string;
  offline: boolean;
  country: string | null | undefined;
  vatRegistered: boolean;
  pricesIncludeVat: boolean;
  standardRateBps: number;
  taxAuthority: "fta" | "zatca";
}) {
  const { t } = useLocale();
  const currency = useBusinessCurrency();
  const cached = useReceiptProfile();
  const identity = invoiceIdentity();
  const home = activeStore();
  const [form, setForm] = useState<ReceiptSettings | null>(null);
  const [saved, setSaved] = useState<ReceiptSettings | null>(null);
  const [profileCountry, setProfileCountry] = useState<string | null>(country ?? null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoMode, setLogoMode] = useState<LogoMode>("dither");
  const [logoBusy, setLogoBusy] = useState(false);
  const [paper, setPaper] = useState<Paper>("80mm");
  const [stores, setStores] = useState<Store[]>([]);
  const [previewStoreId, setPreviewStoreId] = useState(home.id);
  const fileInput = useRef<HTMLInputElement>(null);
  const fileId = useId();

  // Fallback snapshot and country are read at load time only: cache updates and settings polls must not reset an in-progress edit.
  const fallbackSnapshot = useEffectEvent(() => ({ cached, country }));

  useEffect(() => {
    const { cached, country } = fallbackSnapshot();
    let live = true;
    const apply = (profile: ReceiptProfile, syncCache: boolean) => {
      if (!live) return;
      setForm(profile.settings);
      setSaved(profile.settings);
      setProfileCountry(profile.country ?? country ?? null);
      setLoadError(null);
      if (syncCache) updateReceiptProfile(profile);
    };
    if (offline) {
      if (cached) apply(cached, false);
      else setLoadError("This register is offline and has no cached receipt layout yet.");
      return () => {
        live = false;
      };
    }
    void retailCall<ReceiptProfile>("GET", `/api/v1/settings/receipt?store_id=${encodeURIComponent(home.id)}`)
      .then((profile) => apply(profile, true))
      .catch((caught) => {
        if (!live) return;
        if (cached) apply(cached, false);
        else setLoadError(messageOf(caught, "Could not load the receipt settings."));
      });
    return () => {
      live = false;
    };
  }, [home.id, offline]);

  useEffect(() => {
    if (offline) return;
    let live = true;
    void retailCall<Store[]>("GET", "/api/v1/stores?limit=200")
      .then((rows) => {
        if (!live) return;
        setStores(rows.filter((store) => !store.is_warehouse && store.is_active !== false));
      })
      .catch(() => {
        if (live) setStores([]);
      });
    return () => {
      live = false;
    };
  }, [offline]);

  useEffect(() => {
    if (previewStoreId) return;
    setPreviewStoreId(home.id);
  }, [home.id, previewStoreId]);

  const sellingStores =
    stores.length > 0
      ? stores
      : [
          {
            id: home.id,
            code: home.code,
            name: home.name,
            currency: home.currency,
            address: home.address ?? null,
            phone: home.phone ?? null,
            is_warehouse: false,
            is_active: true,
            created_at: "",
            updated_at: "",
          } satisfies Store,
        ];
  const previewStore = sellingStores.find((store) => store.id === previewStoreId) ?? sellingStores[0] ?? null;

  const convertLogo = async (file: File, mode: LogoMode) => {
    setLogoBusy(true);
    setError(null);
    try {
      const logo = await prepareLogo(file, mode);
      setForm((current) => (current ? { ...current, logo_png: logo.dataUrl } : current));
    } catch (caught) {
      setError(messageOf(caught, "Could not convert the logo."));
    } finally {
      setLogoBusy(false);
    }
  };

  if (form === null) {
    return (
      <SettingsSection
        title="Receipt layout"
        description="Logo, welcome note and return policy printed on every register receipt and refund slip."
        icon={<Receipt className="h-4 w-4" aria-hidden="true" />}
      >
        <p className="text-sm text-zinc-500">{loadError ?? "Loading receipt settings…"}</p>
      </SettingsSection>
    );
  }

  const dirty = JSON.stringify(tidy(form)) !== JSON.stringify(saved && tidy(saved));
  const set = (patch: Partial<ReceiptSettings>) => {
    setForm({ ...form, ...patch });
    setNotice(null);
    setError(null);
  };

  const save = async () => {
    if (!canManage || offline || !saved) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const latest = await retailCall<ReceiptProfile>(
        "GET",
        `/api/v1/settings/receipt?store_id=${encodeURIComponent(home.id)}`,
      );
      const payload = mergeReceiptSettings(form, saved, latest.settings);
      const profile = await retailCall<ReceiptProfile>("PUT", "/api/v1/settings/receipt", tidy(payload));
      setSaved(profile.settings);
      setForm(profile.settings);
      setProfileCountry(profile.country ?? country ?? null);
      setLogoFile(null);
      updateReceiptProfile(profile);
      void syncBusinessCurrency();
      setNotice("Receipt layout saved. Registers print it after their next sync.");
    } catch (caught) {
      setError(messageOf(caught, "Could not save the receipt layout."));
    } finally {
      setBusy(false);
    }
  };

  const statusTone = !canManage
    ? "neutral"
    : offline
      ? "warn"
      : busy
        ? "busy"
        : dirty
          ? "warn"
          : "ok";
  const status = !canManage
    ? "Read only"
    : offline
      ? "Offline"
      : busy
        ? "Saving…"
        : dirty
          ? "Unsaved changes"
          : "Synced";

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-zinc-600">
          Shared with Business Pro. Legal name and TRN come from Tax & invoicing; each branch prints its own address and
          phone.
        </p>
        <SettingsStatus tone={statusTone}>{status}</SettingsStatus>
      </div>

      <SettingsSection
        title="Receipt layout"
        description="Logo, welcome note and return policy printed on every register receipt and refund slip."
        icon={<Receipt className="h-4 w-4" aria-hidden="true" />}
      >
        {!canManage ? (
          <p role="status" className="mb-4 rounded-xl bg-zinc-50 px-3 py-2 text-sm text-zinc-600">
            {restrictedReason}
          </p>
        ) : null}
        {offline ? (
          <p role="status" className="mb-4 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">
            Offline. Showing the last cached receipt layout. Connect to edit and save.
          </p>
        ) : null}

        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
          <fieldset disabled={!canManage || offline} className="min-w-0 space-y-5">
            <div>
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-500">Logo</p>
              <div className="flex flex-wrap items-center gap-4 rounded-xl border border-zinc-200 p-4">
                <div className="flex h-24 w-48 items-center justify-center overflow-hidden rounded-xl bg-white ring-1 ring-zinc-200">
                  {form.logo_png ? (
                    <img
                      src={form.logo_png}
                      alt="Receipt logo"
                      className="max-h-24 max-w-full [image-rendering:pixelated]"
                    />
                  ) : (
                    <span className="text-xs text-zinc-400">No logo</span>
                  )}
                </div>
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-2">
                    <input
                      ref={fileInput}
                      id={fileId}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      className="sr-only"
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        event.target.value = "";
                        if (!file) return;
                        setLogoFile(file);
                        void convertLogo(file, logoMode);
                      }}
                    />
                    <PosButton
                      variant="secondary"
                      size="sm"
                      disabled={logoBusy || !canManage || offline}
                      onClick={() => fileInput.current?.click()}
                    >
                      <ImagePlus size={16} className="mr-2" aria-hidden="true" />
                      {logoBusy ? "Converting…" : form.logo_png ? "Replace logo" : "Upload logo"}
                    </PosButton>
                    {form.logo_png ? (
                      <PosButton
                        variant="secondary"
                        size="sm"
                        disabled={logoBusy || !canManage || offline}
                        onClick={() => {
                          setLogoFile(null);
                          set({ logo_png: null });
                        }}
                      >
                        <Trash2 size={16} className="mr-2" aria-hidden="true" />
                        Remove
                      </PosButton>
                    ) : null}
                  </div>
                  {logoFile ? (
                    <div
                      className="flex gap-1 rounded-full bg-zinc-100 p-1 text-xs font-semibold"
                      role="radiogroup"
                      aria-label="Conversion"
                    >
                      {(
                        [
                          ["dither", "Photo (dithered)"],
                          ["threshold", "Line art"],
                        ] as const
                      ).map(([mode, label]) => (
                        <button
                          key={mode}
                          type="button"
                          role="radio"
                          aria-checked={logoMode === mode}
                          onClick={() => {
                            setLogoMode(mode);
                            void convertLogo(logoFile, mode);
                          }}
                          className={`rounded-full px-3 py-1.5 transition ${
                            logoMode === mode ? "bg-zinc-900 text-white" : "text-zinc-500 hover:text-zinc-900"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  ) : null}
                  <p className="text-xs text-zinc-500">
                    {form.logo_png
                      ? `Black and white, ${Math.ceil(logoBytes(form.logo_png) / 1024)} KB. Thermal printers have no grey.`
                      : "PNG or JPEG. It is converted to black and white and sized for 58, 70, 72, and 80 mm paper."}
                  </p>
                </div>
              </div>
            </div>

            <SettingsField
              label={t("Receipt language")}
              hint={t("Printed receipts use this language. It does not follow the language of this screen.")}
            >
              <SettingsSelect
                value={form.language ?? "store"}
                options={[
                  { value: "store", label: t("Follow store preference") },
                  { value: "en", label: t("English") },
                  { value: "ar", label: t("العربية") },
                ]}
                onChange={(language) => set({ language: language as ReceiptLanguage })}
              />
            </SettingsField>

            <SettingsFormGrid>
              <SettingsField
                label="Business name"
                hint="Printed under the logo. When set, replaces the tax legal name on the slip."
              >
                <SettingsTextInput
                  placeholder="Baristo Cafe"
                  value={form.business_name ?? ""}
                  onChange={(business_name) => set({ business_name })}
                />
              </SettingsField>
              <SettingsField
                label="Business name (Arabic / Urdu)"
                hint="RTL name on the slip. Branch name prints only when it differs."
              >
                <SettingsTextInput
                  dir="rtl"
                  placeholder="باريستو كافيه"
                  value={form.business_name_ar ?? ""}
                  onChange={(business_name_ar) => set({ business_name_ar })}
                />
              </SettingsField>
              <TextArea
                label="Header note"
                maxLength={200}
                rows={2}
                placeholder="Welcome to our store!"
                value={form.header_text ?? ""}
                onChange={(event) => set({ header_text: event.target.value })}
              />
              <TextArea
                label="Header note (Arabic)"
                dir="rtl"
                maxLength={200}
                rows={2}
                value={form.header_text_ar ?? ""}
                onChange={(event) => set({ header_text_ar: event.target.value })}
              />
              <TextArea
                label="Footer / return policy"
                maxLength={500}
                placeholder="Items can be exchanged within 7 days with this receipt."
                hint='Replaces the default "Thank you. Keep this receipt…" line on sales.'
                value={form.footer_text ?? ""}
                onChange={(event) => set({ footer_text: event.target.value })}
              />
              <TextArea
                label="Footer (Arabic)"
                dir="rtl"
                maxLength={500}
                value={form.footer_text_ar ?? ""}
                onChange={(event) => set({ footer_text_ar: event.target.value })}
              />
              <SettingsField label="Email">
                <SettingsTextInput
                  type="text"
                  inputMode="email"
                  autoComplete="email"
                  placeholder="support@yourstore.ae"
                  value={form.email ?? ""}
                  onChange={(email) => set({ email })}
                />
              </SettingsField>
              <SettingsField label="Website">
                <SettingsTextInput
                  type="text"
                  inputMode="url"
                  placeholder="www.yourstore.ae"
                  value={form.website ?? ""}
                  onChange={(website) => set({ website })}
                />
              </SettingsField>
            </SettingsFormGrid>

            <p className="rounded-xl bg-zinc-50 px-4 py-3 text-xs text-zinc-600">
              TRN still comes from <span className="font-semibold">Tax & invoicing</span>. Business name fields above
              customise what prints under the logo; leave them blank to use the tax legal name. Each branch prints its own
              address and phone from the Stores page. The ZATCA QR code is added automatically when Saudi invoicing is on.
            </p>
          </fieldset>

          <ReceiptPreview
            branding={form}
            country={profileCountry}
            paper={paper}
            onPaper={setPaper}
            storeOptions={sellingStores.map((store) => ({ value: store.id, label: store.name }))}
            storeId={previewStore?.id ?? home.id}
            onStore={setPreviewStoreId}
            dirty={dirty}
            doc={{
              storeName: previewStore?.name ?? home.name,
              storeAddress: previewStore?.address ?? cached?.store?.address ?? null,
              storePhone: previewStore?.phone ?? cached?.store?.phone ?? null,
              legalName: identity.legalName,
              legalNameAr: identity.legalNameAr,
              trn: vatRegistered ? identity.trn : null,
              taxAuthority,
              currency,
              ratePercentBps: vatRegistered ? standardRateBps : 0,
              pricesIncludeVat,
            }}
          />
        </div>

        {notice ? (
          <p role="status" className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
            {notice}
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
          </p>
        ) : null}

        {canManage && !offline ? (
          <div className="mt-4">
            <SettingsSaveBar
              dirty={dirty}
              busy={busy || logoBusy}
              canSave={dirty && !logoBusy}
              onDiscard={() => {
                setForm(saved);
                setLogoFile(null);
                setError(null);
                setNotice(null);
              }}
              onSave={() => void save()}
              saveLabel="Save receipt"
              discardLabel="Discard"
              message="Changes sync with Business Pro and other registers."
            />
          </div>
        ) : null}
      </SettingsSection>

      <p className="inline-flex items-start gap-2 text-xs text-zinc-500">
        <Globe className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          Printer queue, paper width, and cash drawer stay under Connectivity → Printer & Drawer on this register.
        </span>
      </p>
    </div>
  );
}
