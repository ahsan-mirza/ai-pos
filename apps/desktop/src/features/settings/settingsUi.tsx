import {
  Bell,
  Building2,
  ChevronDown,
  ChevronRight,
  CircleDollarSign,
  ClipboardCheck,
  ClipboardList,
  Download,
  FileDown,
  FileText,
  Factory,
  Info,
  Keyboard,
  Layers,
  LayoutDashboard,
  Monitor,
  Package,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Plug,
  Printer,
  Puzzle,
  Receipt,
  Settings,
  ShieldCheck,
  Shirt,
  ShoppingCart,
  Store,
  Tags,
  Users,
  UsersRound,
  Wallet,
  Wifi,
  Workflow,
  type LucideIcon,
} from "lucide-react";
import { useEffect, type ReactNode, type Ref } from "react";
import { PosButton, PosSearchInput } from "../../components/shell/posControls";
import { scopeLabel, settingsNavigationEntries, type SettingsRoute } from "./settingsRoutes";

const ICONS: Record<string, LucideIcon> = {
  overview: LayoutDashboard,
  "business-profile": Building2,
  currency: Wallet,
  tax: Receipt,
  receipts: Printer,
  sales: ShoppingCart,
  catalogue: Package,
  customers: Users,
  export: FileDown,
  staff: UsersRound,
  modules: Puzzle,
  workflows: Workflow,
  "laundry-services": Shirt,
  "laundry-workflows": Workflow,
  "laundry-stations": Factory,
  "laundry-machines": Settings,
  "laundry-quality": ClipboardCheck,
  "laundry-tags": Tags,
  integrations: Plug,
  notifications: Bell,
  audit: ClipboardList,
  terminal: Monitor,
  connectivity: Wifi,
  security: ShieldCheck,
  appearance: Palette,
  keyboard: Keyboard,
  updates: Download,
};

export function SettingsNavigationIcon({ id }: { id: string }) {
  const Icon = ICONS[id] ?? LayoutDashboard;
  return <Icon aria-hidden="true" className="h-[1.125rem] w-[1.125rem] shrink-0" />;
}

export function SettingsSectionCard({ children }: { children: ReactNode }) {
  return <section className="rounded-xl border border-zinc-200 bg-white p-4 sm:p-5">{children}</section>;
}

export function SettingsSection({
  title,
  description,
  action,
  children,
  icon,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <SettingsSectionCard>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          {icon ? (
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">{icon}</span>
          ) : null}
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-zinc-900 sm:text-lg">{title}</h2>
            {description ? <p className="mt-0.5 text-xs text-zinc-500 sm:text-sm">{description}</p> : null}
          </div>
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      <div className="mt-4 min-w-0">{children}</div>
    </SettingsSectionCard>
  );
}

/** Alias for section cards that lead with an icon. */
export const SettingsCard = SettingsSection;

export function SettingsSwitch({
  checked,
  onChange,
  disabled,
  label,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70 disabled:cursor-not-allowed disabled:opacity-50 ${checked ? "bg-primary" : "bg-zinc-200 dark:bg-zinc-700"}`}
    >
      <span
        aria-hidden="true"
        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${checked ? "translate-x-[1.375rem]" : "translate-x-0.5"}`}
      />
    </button>
  );
}

export function SettingsFormGrid({ children }: { children: ReactNode }) {
  return <div className="grid min-w-0 items-start gap-3 sm:grid-cols-2 sm:gap-x-4 sm:gap-y-3">{children}</div>;
}

export function SettingsField({
  label,
  required,
  error,
  hint,
  children,
  htmlFor,
}: {
  label: string;
  required?: boolean;
  error?: string | null;
  hint?: string | null;
  children: ReactNode;
  htmlFor?: string;
}) {
  return (
    <label className="block min-w-0 text-sm" htmlFor={htmlFor}>
      <span className="font-medium text-zinc-800">
        {label}
        {required ? (
          <span className="text-danger" aria-hidden="true">
            {" "}
            *
          </span>
        ) : null}
      </span>
      <span className="mt-1.5 block min-w-0">{children}</span>
      {error ? (
        <span role="alert" className="mt-1 block text-xs text-red-700">
          {error}
        </span>
      ) : hint ? (
        <span className="mt-1 block text-xs text-zinc-500">{hint}</span>
      ) : null}
    </label>
  );
}

/** Toggle that shares SettingsField vertical rhythm so mixed grids align (label → h-11 control → hint). */
export function SettingsToggleField({
  label,
  checked,
  onChange,
  disabled,
  hint,
}: {
  label: string;
  checked: boolean;
  onChange?: (checked: boolean) => void;
  disabled?: boolean;
  hint?: string | null;
}) {
  const locked = disabled === true || onChange == null;
  return (
    <div className="block min-w-0 text-sm">
      <span className="font-medium text-zinc-800">{label}</span>
      <div className="mt-1.5 flex h-11 min-w-0 items-center justify-end rounded-xl border border-zinc-200 bg-white px-3 dark:border-zinc-700 dark:bg-zinc-900">
        <SettingsSwitch label={label} checked={checked} disabled={locked} onChange={onChange ?? (() => undefined)} />
      </div>
      {hint ? <span className="mt-1 block text-xs text-zinc-500">{hint}</span> : null}
    </div>
  );
}

const fieldControlClass =
  "box-border h-11 w-full min-w-0 rounded-xl border border-zinc-200 bg-white px-3 py-0 text-sm text-zinc-900 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:bg-zinc-50 disabled:text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:disabled:bg-zinc-900/60";

export function SettingsTextInput({
  id,
  value,
  onChange,
  disabled,
  readOnly,
  dir,
  placeholder,
  invalid,
  inputRef,
  type = "text",
  autoComplete,
  inputMode,
}: {
  id?: string;
  value: string;
  onChange?: (value: string) => void;
  disabled?: boolean;
  readOnly?: boolean;
  dir?: "auto" | "ltr" | "rtl";
  placeholder?: string;
  invalid?: boolean;
  inputRef?: Ref<HTMLInputElement>;
  type?: "text" | "password";
  autoComplete?: string;
  inputMode?: "text" | "numeric" | "decimal" | "tel" | "email" | "url" | "search";
}) {
  return (
    <input
      ref={inputRef}
      id={id}
      type={type}
      value={value}
      dir={dir}
      placeholder={placeholder}
      readOnly={readOnly}
      disabled={disabled}
      autoComplete={autoComplete}
      inputMode={inputMode}
      aria-invalid={invalid || undefined}
      onChange={(event) => onChange?.(event.target.value)}
      className={`${fieldControlClass} ${invalid ? "border-red-400 focus:border-red-500 focus:ring-red-500/20" : ""} ${readOnly ? "bg-zinc-50" : ""}`}
    />
  );
}

export function SettingsSelect({
  id,
  value,
  disabled,
  readOnly,
  options,
  onChange,
  leading,
}: {
  id?: string;
  value: string;
  disabled?: boolean;
  readOnly?: boolean;
  options: { value: string; label: string }[];
  onChange?: (value: string) => void;
  leading?: ReactNode;
}) {
  if (readOnly) {
    const label = options.find((option) => option.value === value)?.label ?? value;
    return (
      <div
        id={id}
        className={`${fieldControlClass} flex items-center gap-2 bg-zinc-50`}
        aria-readonly="true"
      >
        {leading}
        <span className="min-w-0 flex-1 truncate font-medium text-zinc-900">{label}</span>
      </div>
    );
  }
  return (
    <span className="relative block min-w-0">
      {leading ? <span className="pointer-events-none absolute inset-y-0 start-3 flex items-center">{leading}</span> : null}
      <select
        id={id}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange?.(event.target.value)}
        className={`${fieldControlClass} appearance-none ${leading ? "ps-10" : ""}`}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </span>
  );
}

export function SettingsStatus({
  tone = "neutral",
  children,
}: {
  tone?: "neutral" | "ok" | "warn" | "danger" | "busy";
  children: ReactNode;
}) {
  const toneClass =
    tone === "ok"
      ? "bg-emerald-50 text-emerald-800"
      : tone === "warn"
        ? "bg-amber-50 text-amber-900"
        : tone === "danger"
          ? "bg-red-50 text-red-800"
          : tone === "busy"
            ? "bg-primary/10 text-primary"
            : "bg-zinc-100 text-zinc-700";
  return <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[0.6875rem] font-semibold ${toneClass}`}>{children}</span>;
}

export function SettingsOwnershipBadge({ children }: { children?: ReactNode }) {
  return (
    <p className="inline-flex max-w-full items-start gap-2 text-xs text-zinc-500 sm:text-sm">
      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-400" aria-hidden="true" />
      <span className="min-w-0">{children ?? "Platform managed. Profile is shared with Business Pro."}</span>
    </p>
  );
}

export function SettingsSaveBar({
  message,
  dirty,
  busy,
  canSave,
  onDiscard,
  onSave,
  saveLabel = "Save changes",
  discardLabel = "Discard changes",
}: {
  message?: string;
  dirty: boolean;
  busy: boolean;
  canSave: boolean;
  onDiscard: () => void;
  onSave: () => void;
  saveLabel?: string;
  discardLabel?: string;
}) {
  return (
    <div className="flex flex-col gap-3 border-t border-zinc-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="inline-flex min-w-0 flex-1 items-start gap-2 text-xs text-zinc-500 sm:text-sm">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-400" aria-hidden="true" />
        <span className="min-w-0">{message ?? "Changes sync with Business Pro and other registers."}</span>
      </p>
      <div className="flex shrink-0 flex-row flex-nowrap items-center justify-end gap-2">
        <PosButton variant="secondary" size="sm" disabled={!dirty || busy} onClick={onDiscard}>
          {discardLabel}
        </PosButton>
        <PosButton size="sm" disabled={!canSave || busy} onClick={onSave}>
          {busy ? "Saving…" : saveLabel}
        </PosButton>
      </div>
    </div>
  );
}

export function SettingsReadOnlyNotice({ title, detail }: { title: string; detail: string }) {
  return (
    <SettingsSectionCard>
      <h2 className="text-xl font-semibold text-zinc-900">{title}</h2>
      <p className="mt-2 text-sm text-zinc-600">{detail}</p>
    </SettingsSectionCard>
  );
}

export function SettingsEmptyState({ title, detail }: { title: string; detail: string }) {
  return <p className="rounded-2xl border border-dashed border-zinc-200 bg-white px-4 py-6 text-sm text-zinc-500">{title}. {detail}</p>;
}

export function SettingsConfirmationDialog({
  title,
  subtitle,
  busy,
  error,
  confirmLabel,
  onCancel,
  onConfirm,
  children,
}: {
  title: string;
  subtitle: string;
  busy: boolean;
  error: string | null;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
  children: ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center" role="presentation" onMouseDown={onCancel}>
      <div role="dialog" aria-modal="true" aria-label={title} className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl" onMouseDown={(event) => event.stopPropagation()}>
        <h2 className="text-lg font-semibold text-zinc-900">{title}</h2>
        <p className="mt-1 text-sm text-zinc-500">{subtitle}</p>
        <div className="mt-4 space-y-3 text-sm text-zinc-700">{children}</div>
        {error ? <p role="alert" className="mt-3 text-sm text-red-700">{error}</p> : null}
        <div className="mt-5 flex justify-end gap-2">
          <PosButton variant="secondary" size="sm" disabled={busy} onClick={onCancel}>Cancel</PosButton>
          <PosButton size="sm" disabled={busy} onClick={onConfirm}>{confirmLabel}</PosButton>
        </div>
      </div>
    </div>
  );
}

export function SettingsNavigationItem({ item, active, collapsed, onSelect }: { item: SettingsRoute; active: boolean; collapsed: boolean; onSelect: () => void }) {
  return (
    <button
      type="button"
      aria-current={active ? "page" : undefined}
      aria-label={item.label}
      title={item.label}
      onClick={onSelect}
      className={`box-border flex h-10 w-full min-w-0 items-center overflow-hidden rounded-xl text-left text-sm ${collapsed ? "justify-center px-0" : "gap-2.5 px-2.5"} ${active ? "bg-primary text-white" : "text-white/70 hover:bg-white/10 hover:text-white"}`}
    >
      <SettingsNavigationIcon id={item.id} />
      {collapsed ? null : <span className="min-w-0 flex-1 truncate">{item.short}</span>}
    </button>
  );
}

export function SettingsNavigationGroup({
  label,
  open,
  collapsed,
  onToggle,
  children,
}: {
  label: string;
  open: boolean;
  collapsed: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      {collapsed ? (
        <div className="mx-auto my-1 h-px w-8 bg-white/15" role="separator" aria-label={label} />
      ) : (
        <button type="button" aria-expanded={open} onClick={onToggle} className="box-border flex h-9 w-full min-w-0 items-center gap-2 overflow-hidden rounded-lg px-2.5 text-left text-[0.6875rem] font-semibold uppercase tracking-wide text-white/45 hover:bg-white/10 hover:text-white/70">
          <span className="min-w-0 flex-1 truncate">{label}</span>
          <ChevronDown aria-hidden="true" className={`h-3.5 w-3.5 shrink-0 transition-transform ${open ? "" : "-rotate-90"}`} />
        </button>
      )}
      {collapsed || open ? <div className="min-w-0 space-y-0.5">{children}</div> : null}
    </div>
  );
}

export function SettingsScopeBadge({ scope, managed }: { scope: SettingsRoute["scope"]; managed: boolean }) {
  return <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-[0.6875rem] font-semibold text-zinc-600">{scopeLabel(scope, managed)}</span>;
}

export function SettingsSidebarSearch({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return <PosSearchInput tone="inverse" value={value} onChange={onChange} placeholder="Search settings..." label="Search settings" />;
}

/** @deprecated Prefer SettingsSidebarSearch. */
export const SettingsSearch = SettingsSidebarSearch;

export function SettingsNavigationCard({ item, onOpen }: { item: SettingsRoute; onOpen: () => void }) {
  const Icon = ICONS[item.id] ?? LayoutDashboard;
  return (
    <button
      type="button"
      onClick={onOpen}
      className="box-border flex min-h-[4.25rem] w-full min-w-0 items-center gap-3 rounded-xl border border-zinc-200 bg-white px-3.5 py-3 text-left shadow-sm shadow-zinc-900/[0.02] transition-colors hover:border-primary/40 hover:bg-primary/[0.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
        <Icon aria-hidden="true" className="h-4 w-4" strokeWidth={1.75} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold leading-5 text-zinc-900">{item.label}</span>
        <span className="mt-0.5 line-clamp-2 text-xs leading-4 text-zinc-500">{item.description}</span>
      </span>
      <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-zinc-300" />
    </button>
  );
}

/** @deprecated Prefer SettingsNavigationCard. */
export const SettingsCategoryCard = SettingsNavigationCard;

export function SettingsNavigationGrid({
  title,
  description,
  items,
  onOpen,
}: {
  title: string;
  description: string;
  items: SettingsRoute[];
  onOpen: (id: string) => void;
}) {
  if (items.length === 0) return null;
  return (
    <section className="min-w-0" data-settings-nav-grid>
      <h2 className="text-sm font-semibold text-zinc-900">{title}</h2>
      <p className="mt-0.5 text-xs text-zinc-500">{description}</p>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {items.map((item) => (
          <SettingsNavigationCard key={item.id} item={item} onOpen={() => onOpen(item.id)} />
        ))}
      </div>
    </section>
  );
}

export type SettingsSummaryItem = {
  id: string;
  label: string;
  value: string;
  icon: LucideIcon;
};

export function SettingsSummaryStrip({ items }: { items: SettingsSummaryItem[] }) {
  const visible = items.filter((item) => item.value.trim() !== "");
  if (visible.length === 0) return null;
  return (
    <dl
      data-settings-summary
      className="grid min-w-0 grid-cols-1 gap-0 overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm shadow-zinc-900/[0.02] sm:grid-cols-2 xl:grid-cols-5"
    >
      {visible.map((item, index) => {
        const Icon = item.icon;
        const divider =
          index === 0
            ? ""
            : "border-t border-zinc-100 sm:border-t-0 sm:border-s sm:border-zinc-100";
        return (
          <div key={item.id} className={`flex min-w-0 items-center gap-2.5 px-3.5 py-3 ${divider}`}>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Icon aria-hidden="true" className="h-4 w-4" strokeWidth={1.75} />
            </span>
            <div className="min-w-0">
              <dt className="truncate text-[0.6875rem] font-medium text-zinc-500">{item.label}</dt>
              <dd className="truncate text-sm font-semibold text-zinc-900" title={item.value}>
                {item.value}
              </dd>
            </div>
          </div>
        );
      })}
    </dl>
  );
}

export function SettingsOverview({
  business,
  system,
  onOpen,
  summary,
}: {
  business: SettingsRoute[];
  system: SettingsRoute[];
  onOpen: (id: string) => void;
  summary?: SettingsSummaryItem[];
}) {
  const businessCards = settingsNavigationEntries(business);
  const systemCards = settingsNavigationEntries(system);
  return (
    <div className="flex min-w-0 flex-col gap-6" data-settings-overview>
      {summary ? <SettingsSummaryStrip items={summary} /> : null}
      <SettingsNavigationGrid
        title="Business settings"
        description="Configure how your business works."
        items={businessCards}
        onOpen={onOpen}
      />
      <SettingsNavigationGrid
        title="System & register"
        description="Configure this register, devices and local operations."
        items={systemCards}
        onOpen={onOpen}
      />
    </div>
  );
}

export function SettingsSidebar({
  title,
  collapsed,
  onToggle,
  query,
  onQuery,
  business,
  system,
  results,
  active,
  businessOpen,
  systemOpen,
  onToggleBusiness,
  onToggleSystem,
  onSelect,
}: {
  title: string;
  collapsed: boolean;
  onToggle: () => void;
  query: string;
  onQuery: (value: string) => void;
  business: SettingsRoute[];
  system: SettingsRoute[];
  results: SettingsRoute[];
  active: string;
  businessOpen: boolean;
  systemOpen: boolean;
  onToggleBusiness: () => void;
  onToggleSystem: () => void;
  onSelect: (id: string) => void;
}) {
  const searching = query.trim() !== "";
  useEffect(() => {
    const current = document.querySelector("[aria-label='Settings sections'] [aria-current='page']");
    current?.scrollIntoView({ block: "nearest" });
  }, [active, collapsed]);
  return (
    <aside aria-label="Settings sections" className={`box-border flex h-full min-h-0 shrink-0 flex-col overflow-hidden bg-zinc-900 py-4 text-white ${collapsed ? "w-[4.5rem]" : "w-[14.5rem]"}`}>
      <div className={`flex shrink-0 items-start gap-2 ${collapsed ? "justify-center px-2" : "px-3"}`}>
        {collapsed ? null : (
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold leading-5">{title}</h2>
            <p className="mt-0.5 text-xs leading-4 text-white/55">Each section opens on its own.</p>
          </div>
        )}
        <SettingsCollapseButton collapsed={collapsed} onClick={onToggle} />
      </div>
      {collapsed ? null : (
        <div className="shrink-0 px-3 pt-3">
          <SettingsSidebarSearch value={query} onChange={onQuery} />
        </div>
      )}
      <nav className="custom-scrollbar mt-4 min-h-0 min-w-0 flex-1 space-y-2 overflow-x-hidden overflow-y-auto px-2 pb-3">
        {searching ? (
          results.length === 0 ? (
            <p className="px-2 text-xs text-white/55">No matching settings.</p>
          ) : (
            results.map((item) => (
              <SettingsNavigationItem key={item.id} item={item} active={item.id === active} collapsed={collapsed} onSelect={() => onSelect(item.id)} />
            ))
          )
        ) : (
          <>
            <SettingsNavigationGroup label="Business settings" open={businessOpen} collapsed={collapsed} onToggle={onToggleBusiness}>
              {business.map((item) => (
                <SettingsNavigationItem key={item.id} item={item} active={item.id === active} collapsed={collapsed} onSelect={() => onSelect(item.id)} />
              ))}
            </SettingsNavigationGroup>
            <SettingsNavigationGroup label="System & register" open={systemOpen} collapsed={collapsed} onToggle={onToggleSystem}>
              {system.map((item) => (
                <SettingsNavigationItem key={item.id} item={item} active={item.id === active} collapsed={collapsed} onSelect={() => onSelect(item.id)} />
              ))}
            </SettingsNavigationGroup>
          </>
        )}
      </nav>
    </aside>
  );
}

export function SettingsCollapseButton({ collapsed, onClick }: { collapsed: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-label={collapsed ? "Expand settings navigation" : "Collapse settings navigation"} onClick={onClick} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white/70 hover:bg-white/10">
      {collapsed ? <PanelLeftOpen aria-hidden="true" className="h-4 w-4" /> : <PanelLeftClose aria-hidden="true" className="h-4 w-4" />}
    </button>
  );
}

export function SettingsPageHeader({
  title,
  subtitle,
  business,
  typeLabel,
  modules,
  branch,
  activated,
  registerCode,
}: {
  title: string;
  subtitle: string;
  business: string;
  typeLabel: string;
  modules: number;
  branch?: string | null;
  activated?: boolean | null;
  registerCode?: string | null;
}) {
  const branchLabel = branch?.trim() ?? "";
  const registerLabel = registerCode?.trim() ?? "";
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0 max-w-3xl">
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">{title}</h1>
        {subtitle.trim() ? <p className="mt-1 text-sm text-zinc-500">{subtitle}</p> : null}
        {branchLabel || activated != null || registerLabel ? (
          <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-zinc-600">
            {branchLabel ? (
              <span>
                Branch <span className="font-semibold text-zinc-900">{branchLabel}</span>
              </span>
            ) : null}
            {branchLabel && activated != null ? <span className="text-zinc-300" aria-hidden="true">•</span> : null}
            {activated != null ? (
              <span
                data-settings-activation
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  activated ? "bg-emerald-50 text-emerald-700" : "bg-zinc-100 text-zinc-600"
                }`}
              >
                {activated ? "Activated" : "Not activated"}
              </span>
            ) : null}
            {(branchLabel || activated != null) && registerLabel ? <span className="text-zinc-300" aria-hidden="true">•</span> : null}
            {registerLabel ? (
              <span>
                Register <span className="font-semibold text-zinc-900">{registerLabel}</span>
              </span>
            ) : null}
          </p>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-semibold text-zinc-900">{business}</span>
        <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">{typeLabel}</span>
        <span className="text-zinc-500">{modules} modules</span>
      </div>
    </div>
  );
}

export function overviewSummaryItems(input: {
  businessName: string;
  profileLabel: string;
  registerCode: string | null | undefined;
  currency: string | null | undefined;
  taxLabel: string | null | undefined;
}): SettingsSummaryItem[] {
  return [
    { id: "business", label: "Business", value: input.businessName, icon: Store },
    { id: "profile", label: "Profile", value: input.profileLabel, icon: Layers },
    { id: "register", label: "Register", value: input.registerCode?.trim() || "", icon: Monitor },
    { id: "currency", label: "Currency", value: input.currency?.trim() || "", icon: CircleDollarSign },
    { id: "tax", label: "Tax", value: input.taxLabel?.trim() || "", icon: FileText },
  ];
}

export function StoreInformationSummary({
  country,
  location,
  currency,
  storeCode,
  taxNumber,
}: {
  country: string;
  location: string;
  currency: string;
  storeCode: string;
  taxNumber: string;
}) {
  const fields = [
    ["Country", country],
    ["Location", location],
    ["Currency", currency],
    ["Store code", storeCode],
    ["Tax registration number", taxNumber],
  ];
  return (
    <dl className="grid gap-4 rounded-xl border border-zinc-200 bg-white p-4 sm:grid-cols-2 xl:grid-cols-5">
      {fields.map(([label, value]) => (
        <div key={label}>
          <dt className="text-xs font-medium text-zinc-500">{label}</dt>
          <dd className="mt-1 text-sm font-semibold text-zinc-900">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function SettingsLayout({ sidebar, children }: { sidebar: ReactNode; children: ReactNode }) {
  return (
    <div className="flex h-full min-h-0 w-full overflow-hidden bg-slate-50">
      {sidebar}
      <div className="min-h-0 min-w-0 flex-1 overflow-y-auto p-4 md:p-6">{children}</div>
    </div>
  );
}
