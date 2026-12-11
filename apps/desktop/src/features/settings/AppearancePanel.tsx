import { formatMoney, type BusinessSettings } from "@ai-pos/shared-types";
import { LanguageSwitch, useLocale } from "@ai-pos/ui";
import { useReducedMotion } from "framer-motion";
import {
  Accessibility,
  AlertTriangle,
  Check,
  Eye,
  Info,
  LayoutGrid,
  Monitor,
  Moon,
  Palette,
  RotateCcw,
  Search,
  ShoppingCart,
  Sun,
  Type,
} from "lucide-react";
import { useId, useMemo, useState, type ReactNode } from "react";
import { useRegisterLayout, type CatalogDensity, type RegisterTheme } from "../../components/RegisterLayout";
import {
  DEFAULT_PRIMARY,
  PRIMARY_PRESETS,
  contrastWithWhite,
  normalizeHex,
  savePrimaryColor,
  storedPrimaryColor,
} from "../../lib/theme";
import { useBusinessCurrency } from "../checkout/currency";
import { settingsLocation, settingsSection } from "./settingsRoutes";
import {
  SettingsCard,
  SettingsField,
  SettingsFormGrid,
  SettingsOwnershipBadge,
  SettingsSelect,
  SettingsStatus,
  SettingsSwitch,
  SettingsTextInput,
} from "./settingsUi";

const MIN_CONTRAST = 3;

function themeLabel(theme: RegisterTheme): string {
  if (theme === "dark") return "Dark";
  if (theme === "system") return "System";
  return "Light";
}

function densityLabel(density: CatalogDensity): string {
  if (density === "compact") return "Compact";
  if (density === "large") return "Large touch";
  return "Comfortable";
}

function AppearanceLivePreview({
  theme,
  density,
  showImages,
  currency,
  locale,
}: {
  theme: RegisterTheme;
  density: CatalogDensity;
  showImages: boolean;
  currency: string;
  locale: string;
}) {
  const dark =
    theme === "dark" || (theme === "system" && typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  const tile = density === "large" ? "h-14" : density === "compact" ? "h-9" : "h-11";
  return (
    <div
      data-appearance-preview
      data-preview-theme={theme}
      data-preview-density={density}
      data-preview-images={showImages ? "on" : "off"}
      data-preview-locale={locale}
      dir={locale === "ar" ? "rtl" : "ltr"}
      className={`overflow-hidden rounded-xl border p-3 ${dark ? "border-zinc-700 bg-zinc-950 text-zinc-100" : "border-zinc-200 bg-white text-zinc-900"}`}
    >
      <p className={`text-[0.6875rem] font-semibold uppercase tracking-wider ${dark ? "text-zinc-400" : "text-zinc-500"}`}>Live preview</p>
      <div className={`mt-3 flex ${tile} items-center gap-2 rounded-xl bg-primary px-3 text-sm text-white`}>
        <ShoppingCart className="h-4 w-4 shrink-0" aria-hidden="true" />
        Checkout
      </div>
      <div className={`mt-2 flex ${tile} items-center gap-2 rounded-xl border px-3 text-xs ${dark ? "border-zinc-800 text-zinc-400" : "border-zinc-200 text-zinc-500"}`}>
        <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        Scan or search…
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {[0, 1].map((index) => (
          <div
            key={index}
            className={`overflow-hidden rounded-lg border ${dark ? "border-zinc-800 bg-zinc-900" : "border-zinc-200 bg-zinc-50"}`}
          >
            {showImages ? (
              <div className={`flex items-center justify-center bg-primary/15 ${density === "compact" ? "h-8" : density === "large" ? "h-14" : "h-11"}`}>
                <LayoutGrid className="h-4 w-4 text-primary" aria-hidden="true" />
              </div>
            ) : null}
            <div className="px-2 py-1.5">
              <p className="truncate text-[0.6875rem] font-semibold">Sample item</p>
              <p className={`text-[0.625rem] tabular-nums ${dark ? "text-zinc-400" : "text-zinc-500"}`}>{formatMoney(1250, currency)}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AppearancePanel({
  cashier: _cashier,
  settings = null,
}: {
  cashier: string;
  settings?: BusinessSettings | null;
  /** @deprecated Hardware lives under Connectivity & Offline. Kept for call-site compatibility. */
  part?: "appearance" | "hardware";
  canConfigure?: boolean;
  canManageReceiptLanguage?: boolean;
}) {
  void _cashier;
  const { theme, setTheme, density, setDensity, showImages, setShowImages } = useRegisterLayout();
  const { locale, setLocale } = useLocale();
  const currency = useBusinessCurrency();
  const reducedMotion = useReducedMotion() === true;
  const [color, setColor] = useState(() => storedPrimaryColor() ?? DEFAULT_PRIMARY);
  const [hexText, setHexText] = useState(color);
  const hexId = useId();
  const brandColor = settings?.primary_color?.trim() || null;

  const choose = (hex: string) => {
    const next = normalizeHex(hex);
    if (next === null) return;
    setColor(next);
    setHexText(next);
    savePrimaryColor(next);
  };

  const resetDefaults = () => {
    setTheme("light");
    setDensity("comfortable");
    setShowImages(true);
    choose(DEFAULT_PRIMARY);
    setLocale("en");
  };

  const typed = normalizeHex(hexText);
  const contrast = contrastWithWhite(color);
  const dateSample = useMemo(() => {
    try {
      return new Intl.DateTimeFormat(locale === "ar" ? "ar" : "en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }).format(new Date());
    } catch {
      return "08 Dec 2026";
    }
  }, [locale]);
  const timeSample = useMemo(() => {
    try {
      return new Intl.DateTimeFormat(locale === "ar" ? "ar" : "en-GB", {
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }).format(new Date());
    } catch {
      return "14:30";
    }
  }, [locale]);
  const numberSample = useMemo(() => {
    try {
      return new Intl.NumberFormat(locale === "ar" ? "ar" : "en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(1234.5);
    } catch {
      return "1,234.50";
    }
  }, [locale]);

  const openHardware = () => {
    const next = settingsLocation("hardware");
    const sectionId = settingsSection(next);
    if (window.location.hash !== next) {
      const base = `${window.location.pathname}${window.location.search}`;
      window.history.pushState({ posView: "settings", section: sectionId }, "", `${base}${next}`);
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    }
  };

  return (
    <div className="flex min-w-0 flex-col gap-4" data-settings-appearance>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SettingsOwnershipBadge>
          Theme, accent, density and UI language are saved on this register. They do not change prices, tax or invoices.
        </SettingsOwnershipBadge>
        <SettingsStatus tone="ok">Register local</SettingsStatus>
      </div>

      <div className="grid min-w-0 gap-4 xl:grid-cols-2">
        <SettingsCard icon={<Eye className="h-4 w-4" aria-hidden="true" />} title="Current configuration" description="What this register is using right now.">
          <dl className="grid gap-2 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-zinc-500">Theme</dt>
              <dd className="font-semibold text-zinc-900">{themeLabel(theme)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-zinc-500">Language</dt>
              <dd className="font-semibold text-zinc-900">{locale === "ar" ? "Arabic (AR)" : "English (EN)"}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-zinc-500">Currency format</dt>
              <dd className="font-semibold tabular-nums text-zinc-900">{formatMoney(123450, currency)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-zinc-500">Date / time</dt>
              <dd className="font-semibold text-zinc-900">
                {dateSample} / {timeSample}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-zinc-500">UI density</dt>
              <dd className="font-semibold text-zinc-900">{densityLabel(density)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-zinc-500">Product photos</dt>
              <dd className="font-semibold text-zinc-900">{showImages ? "Shown" : "Hidden"}</dd>
            </div>
          </dl>
          <div className="mt-4">
            <AppearanceLivePreview theme={theme} density={density} showImages={showImages} currency={currency} locale={locale} />
          </div>
        </SettingsCard>

        <SettingsCard icon={<LayoutGrid className="h-4 w-4" aria-hidden="true" />} title="Quick settings" description="Common register preferences.">
          <SettingsFormGrid>
            <RuleRow
              label="Dark mode"
              hint={theme === "system" ? "Following the operating system." : undefined}
              control={
                <SettingsSwitch
                  label="Dark mode"
                  checked={theme === "dark"}
                  onChange={(on) => setTheme(on ? "dark" : "light")}
                />
              }
            />
            <RuleRow
              label="Compact UI"
              control={<SettingsSwitch label="Compact UI" checked={density === "compact"} onChange={(on) => setDensity(on ? "compact" : "comfortable")} />}
            />
            <RuleRow
              label="Show item images"
              control={<SettingsSwitch label="Show item images" checked={showImages} onChange={setShowImages} />}
            />
            <RuleRow
              label="Large touch buttons"
              control={
                <SettingsSwitch label="Large touch buttons" checked={density === "large"} onChange={(on) => setDensity(on ? "large" : "comfortable")} />
              }
            />
            <SettingsField label="Application language">
              <div className="flex h-11 items-center">
                <LanguageSwitch />
              </div>
            </SettingsField>
          </SettingsFormGrid>
        </SettingsCard>

        <SettingsCard icon={<Palette className="h-4 w-4" aria-hidden="true" />} title="Theme & color" description="Saved on this register and applied immediately.">
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: "light" as const, label: "Light", icon: Sun },
                { id: "dark" as const, label: "Dark", icon: Moon },
                { id: "system" as const, label: "System", icon: Monitor },
              ] as const
            ).map(({ id, label, icon: Icon }) => {
              const selected = theme === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setTheme(id)}
                  className={`flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl border px-2 py-3 text-sm font-semibold ${
                    selected ? "border-primary bg-primary/10 text-primary" : "border-zinc-200 text-zinc-700 hover:border-zinc-300"
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {label}
                  {selected ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : null}
                </button>
              );
            })}
          </div>
          <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-zinc-500">Accent color</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {PRIMARY_PRESETS.map((preset) => {
              const selected = color === preset.hex;
              return (
                <button
                  key={preset.hex}
                  type="button"
                  aria-label={preset.name}
                  aria-pressed={selected}
                  title={preset.name}
                  onClick={() => choose(preset.hex)}
                  className={`relative flex h-9 w-9 items-center justify-center rounded-full ring-2 ring-offset-2 ${
                    selected ? "ring-primary" : "ring-transparent"
                  }`}
                  style={{ background: preset.hex }}
                >
                  {selected ? <Check className="h-4 w-4 text-white" aria-hidden="true" /> : null}
                </button>
              );
            })}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <input
              type="color"
              aria-label="Pick a custom accent color"
              value={color.toLowerCase()}
              onChange={(event) => choose(event.target.value)}
              className="h-11 w-14 rounded-xl border border-zinc-200 bg-white p-1"
            />
            <input
              id={hexId}
              value={hexText}
              maxLength={7}
              spellCheck={false}
              aria-invalid={typed === null}
              onChange={(event) => {
                setHexText(event.target.value);
                if (event.target.value.replace("#", "").length === 6) choose(event.target.value);
              }}
              onBlur={() => (typed ? choose(typed) : setHexText(color))}
              className="box-border h-11 w-32 rounded-xl border border-zinc-200 px-3 font-mono text-sm uppercase text-zinc-900 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>
          {typed === null ? (
            <p role="alert" className="mt-2 text-xs text-red-600">
              Enter a hex color such as #F26A21.
            </p>
          ) : null}
          {contrast < MIN_CONTRAST ? (
            <p className="mt-3 flex gap-2 rounded-xl bg-amber-500/10 px-3 py-2 text-xs text-amber-800">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              White labels on {color} are below {MIN_CONTRAST}:1 contrast.
            </p>
          ) : null}
        </SettingsCard>

        <SettingsCard icon={<Type className="h-4 w-4" aria-hidden="true" />} title="Language & regional" description="Display formats follow the UI language. Stored amounts never change.">
          <SettingsFormGrid>
            <SettingsField label="Application language">
              <SettingsSelect
                value={locale}
                onChange={(value) => setLocale(value === "ar" ? "ar" : "en")}
                options={[
                  { value: "en", label: "English (EN)" },
                  { value: "ar", label: "Arabic (AR)" },
                ]}
              />
            </SettingsField>
            <SettingsField label="Date format">
              <SettingsTextInput value={dateSample} readOnly />
            </SettingsField>
            <SettingsField label="Time format">
              <SettingsTextInput value={`24-hour (${timeSample})`} readOnly />
            </SettingsField>
            <SettingsField label="Number format">
              <SettingsTextInput value={numberSample} readOnly />
            </SettingsField>
            <SettingsField label="Currency display" hint="Canonical business currency. Display only.">
              <SettingsTextInput value={formatMoney(123450, currency)} readOnly />
            </SettingsField>
          </SettingsFormGrid>
          <p className="mt-3 text-xs text-zinc-500">
            Receipt language is separate and managed under Receipt printer & drawer.
          </p>
        </SettingsCard>

        <SettingsCard icon={<LayoutGrid className="h-4 w-4" aria-hidden="true" />} title="Display & layout" description="Catalog density on this register. Grid vs list stays on the checkout toolbar.">
          <SettingsFormGrid>
            <SettingsField label="UI density">
              <SettingsSelect
                value={density}
                onChange={(value) => setDensity(value as CatalogDensity)}
                options={[
                  { value: "compact", label: "Compact" },
                  { value: "comfortable", label: "Comfortable (recommended)" },
                  { value: "large", label: "Large touch" },
                ]}
              />
            </SettingsField>
            <SettingsField label="Product photos">
              <SettingsSelect
                value={showImages ? "on" : "off"}
                onChange={(value) => setShowImages(value === "on")}
                options={[
                  { value: "on", label: "Show images" },
                  { value: "off", label: "Hide images" },
                ]}
              />
            </SettingsField>
          </SettingsFormGrid>
        </SettingsCard>

        <SettingsCard icon={<Accessibility className="h-4 w-4" aria-hidden="true" />} title="Accessibility" description="Only preferences that this register already supports.">
          <SettingsFormGrid>
            <RuleRow
              label="Larger touch targets"
              hint="Uses Large touch density."
              control={
                <SettingsSwitch
                  label="Larger touch targets"
                  checked={density === "large"}
                  onChange={(on) => setDensity(on ? "large" : "comfortable")}
                />
              }
            />
            <RuleRow
              label="Reduce motion"
              hint="Follows the operating system preference."
              control={<SettingsSwitch label="Reduce motion" checked={reducedMotion} disabled onChange={() => undefined} />}
            />
            <RuleRow
              label="Visible keyboard focus"
              hint="Focus rings stay on for keyboard navigation."
              control={<SettingsSwitch label="Visible keyboard focus" checked disabled onChange={() => undefined} />}
            />
          </SettingsFormGrid>
        </SettingsCard>
      </div>

      <SettingsCard title="Ownership & sync" description="Register-local appearance is not uploaded as a tenant setting.">
        <dl className="grid gap-2 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-zinc-500">Register preferences</dt>
            <dd className="font-semibold text-zinc-900">Theme, accent, density, images, UI language</dd>
          </div>
          <div>
            <dt className="text-xs text-zinc-500">Business Pro brand color</dt>
            <dd className="font-semibold text-zinc-900">{brandColor ?? "Not set on business settings"}</dd>
          </div>
          <div>
            <dt className="text-xs text-zinc-500">Receipt language</dt>
            <dd className="font-semibold text-zinc-900">Hardware settings (shared)</dd>
          </div>
        </dl>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={resetDefaults}
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 text-sm font-semibold text-zinc-800 hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Reset appearance defaults
          </button>
          <button
            type="button"
            onClick={openHardware}
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 text-sm font-semibold text-zinc-800 hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
          >
            Open receipt language
          </button>
        </div>
        <p className="mt-3 inline-flex items-start gap-2 text-xs text-zinc-500">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            Changes apply immediately on this register. Catalog grid or list remains on the checkout toolbar for the signed-in cashier.
          </span>
        </p>
      </SettingsCard>
    </div>
  );
}

function RuleRow({ label, hint, control }: { label: string; hint?: string; control: ReactNode }) {
  return (
    <div className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-zinc-100 bg-zinc-50 px-3 py-2.5 sm:col-span-2">
      <div className="min-w-0">
        <p className="text-sm font-medium text-zinc-900">{label}</p>
        {hint ? <p className="mt-0.5 text-[0.6875rem] leading-snug text-zinc-500">{hint}</p> : null}
      </div>
      {control}
    </div>
  );
}
