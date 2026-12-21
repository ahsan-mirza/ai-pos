/**
 * Register Settings (Connectivity & offline) shared surfaces.
 * Thin wrappers over settingsUi so all six tabs share one compact language
 * without inventing a parallel design system.
 */
import { CheckCircle2, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { AxizTabs } from "@ai-pos/ui";
import { ui } from "../../../components/shell/tokens";
import {
  SettingsEmptyState,
  SettingsField,
  SettingsFormGrid,
  SettingsOwnershipBadge,
  SettingsSaveBar,
  SettingsSection,
  SettingsSectionCard,
  SettingsSelect,
  SettingsStatus,
  SettingsSwitch,
} from "../settingsUi";
import { CONNECTIVITY_TABS, type ConnectivityTab } from "../settingsRoutes";

export const RegisterSettingsCard = SettingsSectionCard;
export const RegisterSettingsSection = SettingsSection;
export const RegisterSettingsStatus = SettingsStatus;
export const RegisterSettingsFormGrid = SettingsFormGrid;
export const RegisterSettingsField = SettingsField;
export const RegisterSettingsSelect = SettingsSelect;
export const RegisterSettingsSwitch = SettingsSwitch;
export const RegisterSettingsSaveBar = SettingsSaveBar;
export const RegisterSettingsEmptyState = SettingsEmptyState;

export function RegisterSettingsLayout({ children }: { children: ReactNode }) {
  return (
    <div className="space-y-4" data-settings-connectivity data-register-settings>
      {children}
    </div>
  );
}

export function RegisterSettingsTabs({
  activeTab,
  onChange,
}: {
  activeTab: ConnectivityTab;
  onChange: (tab: string) => void;
}) {
  return (
    <AxizTabs
      ariaLabel="Register settings sections"
      tabs={CONNECTIVITY_TABS.map((item) => ({ id: item.id, label: item.label }))}
      activeTab={activeTab}
      onChange={onChange}
      controls="register-settings-panel"
    />
  );
}

export function RegisterSettingsPageHeader({
  icon: Icon,
  title,
  status,
  action,
  hint,
}: {
  icon: LucideIcon;
  title: string;
  status?: ReactNode;
  action?: ReactNode;
  hint?: string;
}) {
  return (
    <RegisterSettingsCard>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Icon className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-zinc-900 sm:text-lg">{title}</h2>
            {hint ? <p className="mt-0.5 text-xs text-zinc-500 sm:text-sm">{hint}</p> : null}
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {status}
          {action}
        </div>
      </div>
    </RegisterSettingsCard>
  );
}

export function RegisterSettingsKeyValueList({
  rows,
  columns = 1,
}: {
  rows: { label: string; value: ReactNode; hide?: boolean }[];
  columns?: 1 | 2;
}) {
  const visible = rows.filter((row) => !row.hide);
  return (
    <dl
      className={`grid gap-x-6 gap-y-2 text-sm ${columns === 2 ? "sm:grid-cols-2" : ""}`}
      data-register-settings="key-value"
    >
      {visible.map((row) => (
        <div key={row.label} className="flex min-w-0 items-start justify-between gap-3 sm:justify-start sm:gap-4">
          <dt className="w-32 shrink-0 text-zinc-500 sm:w-36">{row.label}</dt>
          <dd className="min-w-0 flex-1 break-words font-medium text-zinc-900">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function RegisterSettingsMetric({
  label,
  value,
  tone,
}: {
  label: string;
  value: ReactNode;
  tone?: "neutral" | "ok" | "warn" | "danger";
}) {
  const valueClass =
    tone === "ok"
      ? "text-emerald-700"
      : tone === "warn"
        ? "text-amber-800"
        : tone === "danger"
          ? "text-red-700"
          : "text-zinc-900";
  return (
    <div className="rounded-xl border border-zinc-200 px-3 py-2.5" data-register-settings="metric">
      <p className="text-xs text-zinc-500">{label}</p>
      <p className={`mt-0.5 text-lg font-semibold tabular-nums ${valueClass}`}>{value}</p>
    </div>
  );
}

export function RegisterSettingsActionBar({ children }: { children: ReactNode }) {
  return <div className="mt-4 flex flex-wrap gap-2">{children}</div>;
}

export function RegisterSettingsSecondaryButton({
  children,
  onClick,
  disabled,
  title,
  ariaLabel,
}: {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  title?: string;
  ariaLabel?: string;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex h-11 min-h-[2.75rem] items-center gap-1.5 px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40 ${ui.secondaryAction}`}
    >
      {children}
    </button>
  );
}

export function RegisterSettingsPrimaryButton({
  children,
  onClick,
  disabled,
  title,
}: {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  title?: string;
}) {
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onClick={onClick}
      className="inline-flex h-11 min-h-[2.75rem] items-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40"
    >
      {children}
    </button>
  );
}

export function RegisterSettingsOutlineButton({
  children,
  onClick,
  disabled,
  title,
  ariaLabel,
}: {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  title?: string;
  ariaLabel?: string;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={onClick}
      className="inline-flex h-11 min-h-[2.75rem] items-center gap-1.5 rounded-xl border border-primary/40 bg-white px-4 text-sm font-semibold text-primary disabled:cursor-not-allowed disabled:opacity-40"
    >
      {children}
    </button>
  );
}

export function RegisterSettingsErrorState({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">
      {children}
    </p>
  );
}

export function RegisterSettingsLoadingState({ label = "Loading…" }: { label?: string }) {
  return <p className="text-sm text-zinc-500">{label}</p>;
}

export function RegisterSettingsHealthRow({
  ok,
  label,
  detail,
}: {
  ok: boolean;
  label: string;
  detail: string;
}) {
  return (
    <li className="flex items-center justify-between gap-3 rounded-xl border border-zinc-200 px-3 py-2 text-sm">
      <span className="text-zinc-700">{label}</span>
      <span className={`inline-flex items-center gap-1 text-xs font-semibold ${ok ? "text-emerald-700" : "text-amber-800"}`}>
        {ok ? <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> : null}
        {detail}
      </span>
    </li>
  );
}

export function RegisterSettingsNavCard({
  title,
  status,
  detail,
  actionLabel,
  onOpen,
}: {
  title: string;
  status: ReactNode;
  detail: string;
  actionLabel: string;
  onOpen: () => void;
}) {
  return (
    <RegisterSettingsSection title={title}>
      <div className="flex flex-wrap items-center gap-2">{status}</div>
      <p className="mt-2 text-sm text-zinc-600">{detail}</p>
      <RegisterSettingsActionBar>
        <RegisterSettingsSecondaryButton onClick={onOpen}>{actionLabel}</RegisterSettingsSecondaryButton>
      </RegisterSettingsActionBar>
    </RegisterSettingsSection>
  );
}

export function RegisterSettingsFootnote({ children }: { children?: ReactNode }) {
  return (
    <div className="pt-1">
      <SettingsOwnershipBadge>{children}</SettingsOwnershipBadge>
    </div>
  );
}

export function formatRegisterBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function formatRegisterWhen(isoOrSeconds: string | number | null | undefined): string {
  if (isoOrSeconds == null || isoOrSeconds === "") return "—";
  if (typeof isoOrSeconds === "number") {
    if (isoOrSeconds <= 0) return "—";
    return new Date(isoOrSeconds * 1000).toLocaleString();
  }
  const date = new Date(isoOrSeconds);
  return Number.isNaN(date.getTime()) ? isoOrSeconds : date.toLocaleString();
}

export function redactRegisterHost(server: string | undefined): string {
  if (!server || server.includes("not-activated")) return "Not activated";
  try {
    const url = new URL(server);
    const host = url.hostname.toLowerCase();
    if (host === "localhost" || host === "127.0.0.1" || host === "::1") {
      return import.meta.env.PROD ? "Loopback (misconfigured in production)" : `${url.protocol}//${url.host}`;
    }
    return `${url.protocol}//${url.host}`;
  } catch {
    return "Invalid URL";
  }
}
