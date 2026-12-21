# Register Settings unified redesign

Date: 17-12-2026  
Surface: Connectivity & offline (`#/settings/connectivity`) — six in-page tabs  
Status: **PASSED WITH LIMITATIONS**

Unified UI/UX consolidation across Overview, Network, Printer & Drawer, Offline Mode, Synchronization, and Data & Diagnostics. Hardware behavior, APIs, SQLite ownership, offline engine, and sync contracts are unchanged. No production deploy.

## Shared component paths

| Component | Path |
|---|---|
| Register Settings UI kit | `apps/desktop/src/features/settings/registerSettings/registerSettingsUi.tsx` |
| Barrel export | `apps/desktop/src/features/settings/registerSettings/index.ts` |
| Tab host | `apps/desktop/src/features/settings/ConnectivityOfflinePanel.tsx` |
| Printer & Drawer product surface | `apps/desktop/src/features/printing/ReceiptHardwareCard.tsx` |
| Existing settings primitives (reused) | `apps/desktop/src/features/settings/settingsUi.tsx` |
| Tab IDs / routes | `apps/desktop/src/features/settings/settingsRoutes.ts` |

Named `RegisterSettings*` components wrap `settingsUi` (card, section, status, field, select, switch, save bar) plus compact helpers: `KeyValueList`, `Metric`, `ActionBar`, `PageHeader`, `Tabs`, `HealthRow`, `NavCard`, `Footnote`, `ErrorState`, `LoadingState`.

## Redundant information removed

| Area | Removed / collapsed |
|---|---|
| Overview | Full connection probe list, decorative offline switch, duplicate sync metrics + Sync Now, nested ownership card |
| Network | “What this means” essay; duplicate Online/Offline restated as prose |
| Printer & Drawer | Nested bordered cards; long branding blurb; queue dump under status; duplicate preview caption; “Open/closed Not reported” noise |
| Offline Mode | Decorative disabled switch; Session mode card that repeated shell offline state |
| Synchronization | “Automatic behavior” checklist essay; duplicate ownership card |
| Data & Diagnostics | Sync Center button (owned by Synchronization); long bullet essay |
| Shell | Register code shown once in `SettingsPageHeader` for Connectivity; tab bodies no longer repeat business/profile/device identity |

## Fields and controls retained

- Network probe / Test connection / activated host class (never silent localhost fallback)
- Printer discovery, Change printer modal, Test receipt, paper width, receipt language (Business Pro sync)
- Drawer Configure + gated Test drawer (profile + voltage safety unchanged)
- Sample receipt preview (settings-only; no print/kick from preview render)
- Offline capability lists (available vs online-required)
- Sync Now, queue metrics, Sync log / error inspection via Sync Center
- SQLite size, available storage, disposable cache clear, redacted diagnostics export
- Weighed-items scale card when capability is on

## Settings ownership matrix

| Setting | Owner | Sync |
|---|---|---|
| Windows queue, port, transport, paper width, drawer profile/voltage/pin | This register (SQLite) | Never business-wide |
| Receipt language | Business Pro canonical; editable on register with `settings:manage` | Bidirectional via existing receipt language API / outbox |
| Business policies / branding layout | Business Pro / Receipt layout screen | Not edited here |
| Connectivity probe, sync queues, cache, diagnostics | Register-local operations | N/A |
| Offline-first engine | Always on | No fake policy toggle |

## Hardware and offline safety evidence

- Drawer kick still requires verified profile + matching voltage (`canTestDrawerFromProbe` / `pulseProfileReady`)
- Test drawer uses the same `openCashDrawer` command path as sale kicks
- Preview uses `settingsPreviewReceipt` + `ReceiptPreviewPanel` only; print/kick are explicit buttons
- Offline Mode documents restrictions via `OFFLINE_NOTICE`; no authorization bypass switches added
- Clear cache calls `clearDisposableCache` only; pending sales/audit not cleared

## Synchronization evidence

- Upload still `flushSync`; counts from `pendingCount` / `rejectedCount` / `conflictCount`
- Sync Center modal unchanged for detailed inspection
- Footnote states success waits for server acknowledgment; no force-sync / queue deletion UI

## Responsive notes

- Two-column grids use `lg:grid-cols-2` / `xl:grid-cols-2` and collapse to a single column on small widths
- Controls use `h-11` / `min-h-[2.75rem]` touch targets
- Key-value lists wrap with `break-words`; no fixed pixel page width
- Manual 100% / 125% / 150% / 200% zoom screenshots were not captured in this pass

## Before / after (structural)

| Tab | Before | After |
|---|---|---|
| Overview | Four dense status cards + ownership strip | Four nav cards to owning tabs + optional data warnings + one footnote |
| Network | Probe card + explanatory essay | Page header + Connection + Diagnostics |
| Printer & Drawer | Nested language/printer/drawer/preview stack | Reference 2×2: printer, drawer, customization, preview |
| Offline Mode | Switch + four prose cards | Page header + available / requires-online lists + compact KV |
| Synchronization | Metrics + checklist + ownership card | Page header + metric strip + queue actions + footnote |
| Data & Diagnostics | Storage + diagnostics with Sync Center | Storage + Health; export/cache only |

Reference visual for Printer & Drawer: design attachment used in this redesign (`Printer & Drawer` configured header, compact KV grids, orange outline test actions, paper pills, sample preview).

## Commands and results

```text
pnpm --filter @ai-pos/desktop exec tsc -p tsconfig.json --noEmit
→ exit 0

pnpm --filter @ai-pos/desktop exec vitest run src/features/settings src/features/printing/printerSettingsModal.test.tsx src/features/printing/settingsPreview.test.tsx src/features/sync/connectivity.test.ts --reporter=dot
→ Test Files  33 passed (33)
→ Tests       137 passed (137)
```

## Outstanding limitations

- Production API deploy for prior-credit B2B gate removal is separate from this UI work.
- Manual zoom and device screenshots for all six tabs were not captured here; layout uses rem/flex/grid only.
- `PrinterSettingsModal` keep its denser editor chrome; only the tab landing surface matches the compact reference.
- Browser preview still cannot run Tauri hardware/network probes (honest empty/desktop-only states retained).
