import type { BusinessProfile } from "@ai-pos/shared-types";
import { AxizTabs } from "@ai-pos/ui";
import {
  Keyboard,
  MonitorSmartphone,
  ScanBarcode,
  Touchpad,
  type LucideIcon,
} from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { DataTable, usePagination, type DataTableColumn } from "../../components/DataTable";
import type { SyncState } from "../../components/shell/syncState";
import { useVirtualKeyboard } from "../../hooks/useVirtualKeyboard";
import { inTauri } from "../../lib/tauri";
import {
  BARCODE_WEDGE,
  KEYBOARD_LAYOUT_ROWS,
  KEYBOARD_TABS,
  SHORTCUT_MODULES,
  commonShortcuts,
  filterShortcuts,
  formatChord,
  highlightedKeys,
  moduleLabel,
  normalizeKeyLabel,
  shortcutsForProfile,
  type KeyboardTabId,
  type ShortcutEntry,
  type ShortcutModule,
} from "./keyboardShortcuts";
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

function PolicyRow({
  label,
  checked,
  hint,
  unavailable,
  children,
}: {
  label: string;
  checked: boolean;
  hint?: string;
  unavailable?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-zinc-100 bg-zinc-50 px-3 py-2.5">
      <div className="flex min-w-0 items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-zinc-900">{label}</p>
          {hint ? <p className="mt-0.5 text-[0.6875rem] leading-snug text-zinc-500">{hint}</p> : null}
          {unavailable ? (
            <p className="mt-0.5 text-[0.6875rem] font-semibold text-amber-800">Unavailable on this register</p>
          ) : null}
        </div>
        <SettingsSwitch label={label} checked={checked} disabled onChange={() => undefined} />
      </div>
      {children && checked ? <div className="mt-3 border-t border-zinc-100 pt-3">{children}</div> : null}
    </div>
  );
}

function SummaryCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "neutral",
}: {
  label: string;
  value: string;
  hint?: string;
  icon: LucideIcon;
  tone?: "neutral" | "ok" | "warn";
}) {
  const iconTone =
    tone === "ok"
      ? "bg-emerald-50 text-emerald-700"
      : tone === "warn"
        ? "bg-amber-50 text-amber-800"
        : "bg-primary/10 text-primary";
  return (
    <article className="flex min-w-0 items-start gap-3 rounded-xl border border-zinc-200 bg-white px-3.5 py-3 shadow-sm">
      <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${iconTone}`}>
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="text-[0.6875rem] font-medium uppercase tracking-wide text-zinc-500">{label}</p>
        <p className="mt-0.5 truncate text-base font-semibold text-zinc-900">{value}</p>
        {hint ? <p className="mt-0.5 text-[0.6875rem] text-zinc-500">{hint}</p> : null}
      </div>
    </article>
  );
}

function KeyboardMap({ activeKeys }: { activeKeys: ReadonlySet<string> }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 overflow-x-auto" aria-label="Keyboard map">
      {KEYBOARD_LAYOUT_ROWS.map((row, rowIndex) => (
        <div key={rowIndex} className="flex min-w-0 flex-wrap justify-center gap-1">
          {row.map((key, keyIndex) => {
            const active = activeKeys.has(normalizeKeyLabel(key));
            const wide =
              key === "Backspace" ||
              key === "Enter" ||
              key === "Shift" ||
              key === "Caps" ||
              key === "Tab" ||
              key === "Space";
            return (
              <span
                key={`${rowIndex}-${keyIndex}-${key}`}
                className={`inline-flex min-h-[1.75rem] items-center justify-center rounded-md border px-1.5 text-[0.625rem] font-semibold tabular-nums ${
                  wide ? "min-w-[3rem]" : "min-w-[1.75rem]"
                } ${
                  active
                    ? "border-primary bg-primary text-white"
                    : "border-zinc-200 bg-zinc-50 text-zinc-600"
                }`}
              >
                {key === "Space" ? "Space" : key}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function ShortcutBadge({ keys }: { keys: readonly string[] }) {
  return (
    <span className="inline-flex items-center rounded-md border border-primary/30 bg-primary/5 px-2 py-0.5 font-mono text-[0.6875rem] font-semibold text-primary">
      {formatChord(keys)}
    </span>
  );
}

export function KeyboardShortcutsPanel({
  profile,
  foodAndBeverage,
  offline = false,
  registerStatus = null,
  onNavigate,
}: {
  profile: BusinessProfile | string;
  foodAndBeverage: boolean;
  offline?: boolean;
  registerStatus?: SyncState | null;
  onNavigate: (id: string) => void;
}) {
  const keyboard = useVirtualKeyboard();
  const native = inTauri();
  const [tab, setTab] = useState<KeyboardTabId>("overview");
  const [mapModule, setMapModule] = useState<ShortcutModule | "all">("checkout");
  const [tableModule, setTableModule] = useState<ShortcutModule | "all">("all");
  const [search, setSearch] = useState("");

  const catalog = useMemo(
    () => shortcutsForProfile(profile, foodAndBeverage, native),
    [profile, foodAndBeverage, native],
  );

  const mapEntries = useMemo(() => {
    if (mapModule === "all") return catalog;
    return catalog.filter((entry) => entry.module === mapModule);
  }, [catalog, mapModule]);

  const activeKeys = useMemo(() => highlightedKeys(mapEntries), [mapEntries]);
  const overviewCommon = useMemo(() => commonShortcuts(catalog), [catalog]);

  const filtered = useMemo(
    () => filterShortcuts(catalog, tableModule, search),
    [catalog, tableModule, search],
  );
  const pager = usePagination({ initialPageSize: 8, resetKeys: [tableModule, search, catalog.length] });
  const pageRows = filtered.slice(pager.offset, pager.offset + pager.pageSize);

  const physicalLabel = keyboard.status.hasPhysicalKeyboard
    ? keyboard.status.connectionType === "bluetooth"
      ? "Bluetooth"
      : "Connected"
    : "None detected";
  const touchLabel = keyboard.enabled ? "Available" : "Hidden";
  const layoutLabel = keyboard.layout ?? "—";

  const statusTone =
    offline || registerStatus?.tone === "offline"
      ? "warn"
      : keyboard.status.hasPhysicalKeyboard
        ? "ok"
        : "neutral";
  const statusLabel = offline
    ? "Offline · local input only"
    : keyboard.status.hasPhysicalKeyboard
      ? "Physical keyboard detected"
      : keyboard.enabled
        ? "Touch keyboard ready"
        : "Keyboard idle";

  const columns: DataTableColumn<ShortcutEntry>[] = [
    {
      id: "action",
      header: "Action",
      cell: (row) => <span className="text-sm font-medium text-zinc-900">{row.action}</span>,
    },
    {
      id: "shortcut",
      header: "Shortcut",
      cell: (row) => <ShortcutBadge keys={row.keys} />,
    },
    {
      id: "description",
      header: "Description",
      cell: (row) => <span className="line-clamp-2 text-xs text-zinc-600">{row.description}</span>,
    },
    {
      id: "module",
      header: "Module",
      cell: (row) => <span className="text-xs text-zinc-700">{moduleLabel(row.module)}</span>,
    },
    {
      id: "status",
      header: "Status",
      cell: () => <SettingsStatus tone="ok">Active</SettingsStatus>,
    },
  ];

  return (
    <div className="flex min-w-0 flex-col gap-4" data-settings-keyboard-shortcuts>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SettingsOwnershipBadge>
          Register-local. Built-in shortcuts are fixed in this app. Shared Business Pro shortcut sync is not
          applicable.
        </SettingsOwnershipBadge>
        <SettingsStatus tone={statusTone}>{statusLabel}</SettingsStatus>
      </div>

      <AxizTabs
        ariaLabel="Keyboard and shortcuts sections"
        activeTab={tab}
        onChange={(id) => setTab(id as KeyboardTabId)}
        tabs={KEYBOARD_TABS.map((item) => ({ id: item.id, label: item.label }))}
      />

      {tab === "overview" ? (
        <div className="flex min-w-0 flex-col gap-4">
          <div className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <SummaryCard
              label="Physical keyboard"
              value={physicalLabel}
              hint={keyboard.status.isTouchDevice ? "Touch device" : "Pointer device"}
              icon={Keyboard}
              tone={keyboard.status.hasPhysicalKeyboard ? "ok" : "warn"}
            />
            <SummaryCard
              label="Touch keyboard"
              value={touchLabel}
              hint="Toggle from the bottom status bar"
              icon={Touchpad}
            />
            <SummaryCard label="Active layout" value={layoutLabel} hint="Follows focused field" icon={MonitorSmartphone} />
            <SummaryCard
              label="Built-in shortcuts"
              value={String(catalog.length)}
              hint="From this register's profile"
              icon={Keyboard}
            />
            <SummaryCard
              label="Barcode wedge"
              value="Active"
              hint={BARCODE_WEDGE.surfaces.join(" · ")}
              icon={ScanBarcode}
              tone="ok"
            />
          </div>

          <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <SettingsCard
              title="Keyboard map"
              description="Highlighted keys match built-in bindings for the selected module."
              action={
                <SettingsSelect
                  value={mapModule}
                  onChange={(value) => setMapModule(value as ShortcutModule | "all")}
                  options={SHORTCUT_MODULES.map((item) => ({ value: item.id, label: item.label }))}
                />
              }
            >
              <KeyboardMap activeKeys={activeKeys} />
            </SettingsCard>

            <div className="flex min-w-0 flex-col gap-4">
              <SettingsCard title="Common shortcuts" description="Profile-aware built-in actions.">
                <ul className="flex flex-col gap-2">
                  {overviewCommon.map((entry) => (
                    <li
                      key={entry.id}
                      className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-zinc-100 bg-zinc-50 px-3 py-2"
                    >
                      <span className="min-w-0 truncate text-sm font-medium text-zinc-900">{entry.action}</span>
                      <ShortcutBadge keys={entry.keys} />
                    </li>
                  ))}
                </ul>
              </SettingsCard>
              <SettingsCard title="Custom shortcuts" description="Editing is not supported on this register.">
                <p className="text-sm text-zinc-600">
                  There is no action registry or SQLite shortcut map. Custom shortcut editing is unavailable. Role and
                  permission checks still apply when built-in actions run.
                </p>
              </SettingsCard>
            </div>
          </div>
        </div>
      ) : null}

      {tab === "shortcuts" ? (
        <SettingsCard
          title={`Shortcut keys (${filtered.length})`}
          description="Read-only reference of built-in bindings. Restore-defaults and remapping are not available."
        >
          {foodAndBeverage ? (
            <p className="mb-3 text-xs text-amber-800">
              Food profiles use F2 for the order-mode bar. Retail search F2 is not active on this profile.
            </p>
          ) : null}
          <div className="mb-3 grid min-w-0 gap-3 sm:grid-cols-2">
            <SettingsField label="Search">
              <SettingsTextInput
                value={search}
                onChange={setSearch}
                placeholder="Search by action, key, module…"
              />
            </SettingsField>
            <SettingsField label="Module">
              <SettingsSelect
                value={tableModule}
                onChange={(value) => setTableModule(value as ShortcutModule | "all")}
                options={SHORTCUT_MODULES.map((item) => ({ value: item.id, label: item.label }))}
              />
            </SettingsField>
          </div>
          <DataTable
            aria-label="Built-in shortcuts"
            columns={columns}
            data={pageRows}
            getRowId={(row) => row.id}
            emptyState={{
              title: "No shortcuts match",
              description: "Try another module or clear the search.",
            }}
            pagination={{
              mode: "server",
              currentPage: pager.page,
              pageSize: pager.pageSize,
              totalRecords: filtered.length,
              onPageChange: pager.setPage,
              onPageSizeChange: pager.setPageSize,
            }}
          />
        </SettingsCard>
      ) : null}

      {tab === "barcode" ? (
        <div className="grid min-w-0 gap-4 xl:grid-cols-2">
          <SettingsCard title="Keyboard-wedge scanner" description="Fixed capture rules from the register barcode wedge.">
            <div className="flex flex-col gap-3">
              <PolicyRow
                label="Use barcode scanner as keyboard input"
                checked
                hint={`Active on ${BARCODE_WEDGE.surfaces.join(" and ")} when focus is outside text fields.`}
              >
                <SettingsFormGrid>
                  <SettingsField label="Scan gap (ms)">
                    <SettingsTextInput value={String(BARCODE_WEDGE.scanGapMs)} readOnly />
                  </SettingsField>
                  <SettingsField label="Minimum length">
                    <SettingsTextInput value={String(BARCODE_WEDGE.minLength)} readOnly />
                  </SettingsField>
                  <SettingsField label="Scan suffix">
                    <SettingsTextInput value={BARCODE_WEDGE.suffix} readOnly />
                  </SettingsField>
                  <SettingsField label="Quantity input mode">
                    <SettingsTextInput value="Unavailable" readOnly />
                  </SettingsField>
                </SettingsFormGrid>
              </PolicyRow>
              <PolicyRow
                label="Auto add item after barcode match"
                checked
                hint="Checkout submitSearch auto-adds a single catalogue hit, serial, or embedded scale barcode."
              />
              <PolicyRow
                label="Editable scan delay / suffix"
                checked={false}
                unavailable
                hint="Delay and suffix are fixed in code. Changing them requires an application update."
              />
            </div>
          </SettingsCard>
          <SettingsCard title="Related settings" description="Synced barcode rules live under Products & inventory.">
            <ul className="flex flex-col gap-2 text-sm text-zinc-700">
              <li className="rounded-xl border border-zinc-100 bg-zinc-50 px-3 py-2">
                Scale embedded barcodes and grocery department keys are Business Pro module settings — not hotkeys.
              </li>
            </ul>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                className="inline-flex h-9 items-center rounded-xl border border-zinc-200 px-3 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
                onClick={() => onNavigate("catalogue")}
              >
                Products &amp; inventory
              </button>
              <button
                type="button"
                className="inline-flex h-9 items-center rounded-xl border border-zinc-200 px-3 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
                onClick={() => onNavigate("connectivity")}
              >
                Connectivity
              </button>
            </div>
          </SettingsCard>
        </div>
      ) : null}

      {tab === "touch" ? (
        <div className="grid min-w-0 gap-4 xl:grid-cols-2">
          <SettingsCard title="Touch keyboard" description="Opens from the Keyboard control on the bottom status bar.">
            <dl className="grid min-w-0 gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-zinc-500">Auto-open</dt>
                <dd className="font-semibold">
                  {!keyboard.status.hasPhysicalKeyboard && keyboard.status.isTouchDevice
                    ? "When no physical keyboard"
                    : "Not required"}
                </dd>
              </div>
              <div>
                <dt className="text-zinc-500">Current layout</dt>
                <dd className="font-semibold">{keyboard.layout ?? "Hidden"}</dd>
              </div>
              <div>
                <dt className="text-zinc-500">Enabled</dt>
                <dd className="font-semibold">{keyboard.enabled ? "Yes" : "No"}</dd>
              </div>
              <div>
                <dt className="text-zinc-500">Shell</dt>
                <dd className="font-semibold">{native ? "Native register" : "Browser preview"}</dd>
              </div>
            </dl>
            <p className="mt-3 text-xs text-zinc-500">
              Scanner fields may set <code className="rounded bg-zinc-100 px-1">data-virtual-keyboard=&quot;disabled&quot;</code> so
              the on-screen keyboard does not open during wedge entry. Toggle state is session UI only and is not synced.
            </p>
            <button
              type="button"
              className="mt-3 inline-flex h-9 items-center rounded-xl bg-primary px-3 text-xs font-semibold text-white hover:bg-primary/90"
              onClick={() => keyboard.toggle()}
            >
              {keyboard.enabled ? "Hide touch keyboard" : "Show touch keyboard"}
            </button>
          </SettingsCard>
          <SettingsCard title="PIN keypad" description="Unlock screen numeric keys when focus is outside an input.">
            <div className="flex flex-col gap-3">
              <PolicyRow
                label="Numeric unlock keypad"
                checked
                hint="Digits 0–9, Backspace, Enter, and Escape on the PIN unlock screen."
              />
              <PolicyRow
                label="Configurable numpad layout"
                checked={false}
                unavailable
                hint="No register preference stores a custom numpad layout."
              />
            </div>
          </SettingsCard>
        </div>
      ) : null}

      <SettingsCard title="Ownership" description="Shortcuts are not a shared Business Pro setting.">
        <dl className="grid min-w-0 gap-3 text-sm sm:grid-cols-2 xl:grid-cols-4">
          <div>
            <dt className="text-zinc-500">Shared sync</dt>
            <dd className="font-semibold">Not applicable</dd>
          </div>
          <div>
            <dt className="text-zinc-500">Ownership</dt>
            <dd className="font-semibold">Register-local</dd>
          </div>
          <div>
            <dt className="text-zinc-500">Built-in shortcuts</dt>
            <dd className="font-semibold tabular-nums">{catalog.length}</dd>
          </div>
          <div>
            <dt className="text-zinc-500">Custom shortcuts</dt>
            <dd className="font-semibold">Unavailable</dd>
          </div>
        </dl>
        <p className="mt-3 text-xs text-zinc-500">
          Hotkeys are not a shared portal sync target. Grocery department keys and scale barcode rules sync under
          Products &amp; inventory. There is no Save or Discard control here.
        </p>
      </SettingsCard>
    </div>
  );
}
