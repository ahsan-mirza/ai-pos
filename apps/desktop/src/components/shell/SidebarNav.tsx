import { Capability, Permission, profileSpec } from "@ai-pos/shared-types";
import { BrandLogo, useLocale } from "@ai-pos/ui";
import {
  Boxes,
  ChefHat,
  Clock,
  Lock,
  Receipt,
  Users,
  MonitorUp,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Repeat,
  RotateCcw,
  Settings,
  ShoppingCart,
  Timer,
  UtensilsCrossed,
  Wallet,
  WashingMachine,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { canOpenInventory } from "../../features/inventory/tabs";
import { openDisplayWindow } from "../../features/display/displayChannel";
import { ShiftModal } from "../../features/shifts/ShiftModal";
import { SyncCenterModal } from "../../features/sync/SyncCenterModal";
import { ClockModal } from "../../features/timeclock/ClockModal";
import { useCapabilities } from "../../lib/capabilities";
import { inTauri, rejectedCount } from "../../lib/tauri";
import { useRegisterLayout } from "../RegisterLayout";
import { registerPageLabel, registerPageTarget } from "../../features/laundry/laundryNav";
import { visibleStations } from "../../features/laundry/productionAccess";
import type { RegisterView } from "./ShellContext";
import { useShell } from "./ShellContext";
import { openSettings, openSidebarPage, ordersRailActive, settingsGearActive } from "./settingsEntry";

type Tool = "clock" | "shift" | "sync" | "display" | "kitchen" | "settings";

interface SidebarNavProps {
  busy: boolean;
  onNavigate: (view: RegisterView) => void;
  onLock: () => void;
}

const allPages: { id: RegisterView; label: string; icon: LucideIcon; capability?: Capability; audience?: "fnb" | "retail"; permission?: string }[] = [
  { id: "checkout", label: "Checkout", icon: ShoppingCart },
  { id: "inventory", label: "Inventory & Stock", icon: Boxes },
  { id: "orders", label: "Orders & Tables", icon: UtensilsCrossed, audience: "fnb" },
  { id: "bills", label: "Sale History", icon: Receipt, audience: "fnb", permission: Permission.PortalReportsRead },
  { id: "customers", label: "Customers", icon: Users, audience: "fnb", permission: Permission.CustomersManage },
  { id: "expenses", label: "Expenses", icon: Wallet, permission: Permission.ExpensesManage },
  { id: "void-waste", label: "Void & Waste", icon: RotateCcw, audience: "fnb" },
  { id: "repairs", label: "Repairs", icon: Wrench, capability: Capability.Repairs },
  { id: "laundry", label: "Laundry", icon: WashingMachine, capability: Capability.LaundryOperations },
  { id: "returns", label: "Returns & Exchanges", icon: RotateCcw, audience: "retail" },
  { id: "reorders", label: "Reorder alerts", icon: Repeat, capability: Capability.CustomerReorders },
];

const allTools: { id: Tool; label: string; hint: string; icon: LucideIcon; desktopOnly: boolean; capability?: Capability; audience?: "fnb" | "retail" }[] = [
  { id: "kitchen", label: "Kitchen display", hint: "Open orders and tickets sent to the kitchen", icon: ChefHat, desktopOnly: false, capability: Capability.Kds, audience: "fnb" as const },
  { id: "clock", label: "Time clock", hint: "Clock in and out with your PIN", icon: Timer, desktopOnly: true },
  { id: "shift", label: "Sale Shift", hint: "X report, pay in / out, close", icon: Clock, desktopOnly: true },
  { id: "sync", label: "Sync Center", hint: "Queued and rejected register events", icon: RefreshCw, desktopOnly: true },
  { id: "display", label: "Customer display", hint: "Open the second screen facing the customer", icon: MonitorUp, desktopOnly: false },
  { id: "settings", label: "Settings", hint: "Accent color, receipt printer and cash drawer", icon: Settings, desktopOnly: false },
];

function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

/** Hover / focus label shown beside an icon while the sidebar is collapsed. */
function Tip({ show, children }: { show: boolean; children: ReactNode }) {
  if (!show) return null;
  return (
    <span
      role="tooltip"
      className="pointer-events-none absolute start-full top-1/2 z-50 ms-3 -translate-y-1/2 whitespace-nowrap rounded-lg bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-white opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100 dark:bg-zinc-100 dark:text-zinc-900"
    >
      {children}
    </span>
  );
}

/** Register rail: dark navy chrome + orange active (AxizPOS sidenav mock). */
const railSurface = "bg-[#0D1B2A] text-white";
const railBorder = "border-white/10";
const itemBase =
  "group relative flex w-full items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/50 disabled:cursor-not-allowed";
const itemIdle = "text-white/80 hover:bg-white/10 hover:text-white disabled:text-white/35 disabled:hover:bg-transparent";
const itemActive = "bg-primary-500 text-white shadow-md shadow-primary-500/35 disabled:opacity-100";
const sectionLabel = "mb-2 px-3 text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-white/40";

/** The register's one navigation sidebar: pages, register tools, cashier and lock. Shared by every page. */
export function SidebarNav({ busy, onNavigate, onLock }: SidebarNavProps) {
  const { t } = useLocale();
  const { session, view } = useShell();
  const { railCollapsed: collapsed, toggleRail } = useRegisterLayout();
  const [tool, setTool] = useState<Tool | null>(null);
  const [hash, setHash] = useState(() => (typeof window === "undefined" ? "" : window.location.hash));
  const [rejected, setRejected] = useState(0);
  const [photoFailed, setPhotoFailed] = useState(false);
  const avatarUrl = session.user.avatar_url ?? null;
  const desktop = inTauri();
  const { enabled, profile, foodAndBeverage, available } = useCapabilities();
  const spec = profileSpec(profile);
  const allows = (audience: "fnb" | "retail" | undefined) =>
    audience === undefined || (audience === "fnb" && foodAndBeverage) || (audience === "retail" && !foodAndBeverage);
  const laundryBusiness = profile === "laundry";
  const pages = allPages.filter((page) => {
    if (page.id === "inventory" && !canOpenInventory(profile, enabled, session.user.permissions)) return false;
    if (page.permission !== undefined && !session.user.permissions.includes(page.permission)) return false;
    if (page.id === "laundry" && (laundryBusiness || visibleStations(session.user.permissions).length === 0)) return false;
    return allows(page.audience) && (page.capability === undefined || enabled.has(page.capability));
  });
  const tools = allTools
    .filter((item) => allows(item.audience) && (item.capability === undefined || enabled.has(item.capability)))
    .map((item) => (item.id === "settings" ? { ...item, label: available ? spec.settingsLabel : "Settings" } : item));
  const who = `${session.user.full_name} · ${session.user.role_name}${session.mode === "offline" ? " · offline unlock" : ""}`;

  useEffect(() => setPhotoFailed(false), [avatarUrl]);

  useEffect(() => {
    const sync = () => setHash(window.location.hash);
    window.addEventListener("hashchange", sync);
    window.addEventListener("popstate", sync);
    return () => {
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("popstate", sync);
    };
  }, []);

  useEffect(() => {
    if (!desktop) return;
    const poll = () => void rejectedCount().then(setRejected).catch(() => undefined);
    poll();
    const timer = window.setInterval(poll, 15_000);
    return () => window.clearInterval(timer);
  }, [desktop, tool]);

  const toolAvailable = (item: (typeof allTools)[number]) =>
    (!item.desktopOnly || desktop) &&
    !(busy && item.id === "shift") &&
    !(busy && item.id === "settings" && view !== "settings");

  const navItem = (key: string, label: string, Icon: LucideIcon, props: { active?: boolean; disabled?: boolean; onClick: () => void; badge?: number; title?: string }) => (
    <button
      key={key}
      type="button"
      aria-label={collapsed ? label : undefined}
      aria-current={props.active ? "page" : undefined}
      title={!collapsed ? props.title : undefined}
      disabled={props.disabled}
      onClick={props.onClick}
      className={`${itemBase} ${collapsed ? "h-10 justify-center px-0" : "h-12"} ${props.active ? itemActive : itemIdle}`}
    >
      <Icon strokeWidth={1.75} aria-hidden="true" className="h-5 w-5 shrink-0" />
      {collapsed ? null : <span className="truncate">{label}</span>}
      {props.badge ? (
        <span
          className={`flex h-5 min-w-5 items-center justify-center rounded-full bg-primary-500 px-1 text-[0.625rem] font-bold tabular-nums text-white ${
            collapsed ? "absolute end-1 top-1" : "ms-auto"
          }`}
        >
          {props.badge}
        </span>
      ) : null}
      <Tip show={collapsed}>{props.title ?? label}</Tip>
    </button>
  );

  const pageButtons = pages.map(({ id, label, icon }) => {
    const shown = registerPageLabel(profile, id, label);
    const target = registerPageTarget(profile, id);
    const active = laundryBusiness && id === "checkout" ? ordersRailActive(profile, view, hash) : view === target;
    return navItem(`${id}-${shown}`, t(shown), icon, {
      active,
      disabled: busy && view !== target,
      onClick: () => openSidebarPage(profile, id, onNavigate),
    });
  });
  const openTool = (id: Tool) => {
    if (id === "display") void openDisplayWindow();
    else if (id === "settings") openSettings(profile, onNavigate);
    else if (id === "kitchen") onNavigate("kitchen");
    else setTool(id);
  };
  const gearActive = settingsGearActive(profile, view, hash);
  const toolButtons = tools.map((item) =>
    navItem(item.id, t(item.label), item.icon, {
      active: (item.id === "settings" && gearActive) || (item.id === "kitchen" && view === "kitchen"),
      disabled: !toolAvailable(item),
      onClick: () => openTool(item.id),
      badge: item.id === "sync" ? rejected : 0,
      title: item.desktopOnly && !desktop ? `${item.label}: available in the desktop app` : `${item.label}: ${item.hint}`,
    }),
  );

  return (
    <>
      <header className={`flex h-9 shrink-0 items-center gap-1 overflow-x-auto border-b px-2 md:hidden ${railSurface} ${railBorder}`} data-register-rail="mobile">
        <BrandLogo variant="mark" tone="dark" alt="" className="me-1 h-7 w-7 shrink-0" />
        {pages.map(({ id, label, icon: Icon }) => {
          const target = registerPageTarget(profile, id);
          const active = laundryBusiness && id === "checkout" ? ordersRailActive(profile, view, hash) : view === target;
          return (
          <button
            key={`${id}-${label}`}
            type="button"
            aria-label={registerPageLabel(profile, id, label)}
            aria-current={active ? "page" : undefined}
            disabled={busy && view !== target}
            onClick={() => openSidebarPage(profile, id, onNavigate)}
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${active ? itemActive : itemIdle}`}
          >
            <Icon aria-hidden="true" className="h-[1.125rem] w-[1.125rem]" />
          </button>
          );
        })}
        {tools.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-label={t(item.label)}
            aria-current={item.id === "settings" && gearActive ? "page" : undefined}
            disabled={!toolAvailable(item)}
            onClick={() => openTool(item.id)}
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg disabled:opacity-40 ${
              (item.id === "settings" && gearActive) || (item.id === "kitchen" && view === "kitchen") ? itemActive : itemIdle
            }`}
          >
            <item.icon aria-hidden="true" className="h-[1.125rem] w-[1.125rem]" />
          </button>
        ))}
        <button
          type="button"
          aria-label={t("Lock register")}
          onClick={onLock}
          disabled={busy}
          className={`ms-auto flex h-8 w-8 shrink-0 items-center justify-center rounded-lg disabled:opacity-40 ${itemIdle}`}
        >
          <Lock aria-hidden="true" className="h-[1.125rem] w-[1.125rem]" />
        </button>
      </header>

      <aside
        aria-label="Register navigation"
        data-register-rail="sidebar"
        className={`hidden h-full min-h-0 shrink-0 flex-col overflow-hidden border-e transition-[width] duration-200 ease-out motion-reduce:transition-none md:flex ${railSurface} ${railBorder} ${
          collapsed ? "w-20" : "w-64"
        }`}
      >
        <div className={`flex h-12 shrink-0 items-center border-b ${railBorder} ${collapsed ? "justify-center gap-1 px-1" : "justify-between gap-2 px-3"}`}>
          <BrandLogo
            variant={collapsed ? "mark" : "wordmark"}
            tone="dark"
            alt=""
            className={collapsed ? "h-7 w-7 shrink-0" : "h-7 min-w-0 max-w-[9.5rem] shrink"}
          />
          <button
            type="button"
            onClick={toggleRail}
            aria-expanded={!collapsed}
            aria-label={t(collapsed ? "Expand sidebar" : "Collapse sidebar")}
            title={t(collapsed ? "Expand sidebar" : "Collapse sidebar")}
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/50 ${
              collapsed ? "bg-primary-500 text-white hover:bg-primary-600" : itemIdle
            }`}
          >
            {collapsed ? (
              <PanelLeftOpen strokeWidth={1.75} aria-hidden="true" className="h-[1.125rem] w-[1.125rem] rtl:scale-x-[-1]" />
            ) : (
              <PanelLeftClose strokeWidth={1.75} aria-hidden="true" className="h-[1.125rem] w-[1.125rem] rtl:scale-x-[-1]" />
            )}
          </button>
        </div>

        <nav aria-label={t("Register")} className={`custom-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 ${collapsed ? "py-2" : "py-3"}`}>
          {collapsed ? null : <p className={sectionLabel}>{t(foodAndBeverage ? "Service" : "Sell")}</p>}
          <div className="flex flex-col gap-1">{pageButtons}</div>
          {collapsed ? (
            <div className="mx-auto my-2 h-px w-8 bg-white/15" />
          ) : (
            <p className={`${sectionLabel} mt-4`}>{t("Register")}</p>
          )}
          <div className="flex flex-col gap-1">{toolButtons}</div>
        </nav>

        <div className={`shrink-0 space-y-1 border-t ${railBorder} ${collapsed ? "p-2" : "p-3"}`}>
          <div
            tabIndex={collapsed ? 0 : undefined}
            role={collapsed ? "img" : undefined}
            aria-label={collapsed ? `Signed in: ${who}` : undefined}
            className={`group relative flex items-center gap-3 rounded-xl py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/50 ${
              collapsed ? "justify-center px-0" : "bg-white/5 px-2.5 ring-1 ring-white/10"
            }`}
            title={collapsed ? undefined : who}
          >
            <span className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary-500/20 text-xs font-bold text-primary-400 ring-1 ring-primary-500/30">
              {avatarUrl && !photoFailed ? (
                <img
                  src={avatarUrl}
                  alt=""
                  className="h-full w-full object-cover"
                  onError={() => setPhotoFailed(true)}
                />
              ) : (
                initialsOf(session.user.full_name)
              )}
              {session.mode === "offline" ? (
                <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-[#0D1B2A] bg-amber-500" />
              ) : null}
            </span>
            {collapsed ? null : (
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-white" dir="auto">{session.user.full_name}</span>
                <span className="block truncate text-xs text-white/55">{session.user.role_name}</span>
              </span>
            )}
            <Tip show={collapsed}>
              <span className="block font-semibold">{session.user.full_name}</span>
              <span className="block text-[0.6875rem] opacity-70">
                {session.user.role_name}
                {session.mode === "offline" ? " · offline unlock" : ""}
              </span>
            </Tip>
          </div>
          {navItem("lock", t("Lock Register"), Lock, { disabled: busy, onClick: onLock, title: t("Lock register / switch cashier") })}
        </div>
      </aside>

      {tool === "shift" ? <ShiftModal session={session} onClose={() => setTool(null)} /> : null}
      {tool === "clock" ? <ClockModal session={session} onClose={() => setTool(null)} /> : null}
      {tool === "sync" ? <SyncCenterModal session={session} onClose={() => setTool(null)} /> : null}
    </>
  );
}
