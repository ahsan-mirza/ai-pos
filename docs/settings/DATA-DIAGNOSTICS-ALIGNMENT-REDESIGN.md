# Data & Diagnostics alignment redesign

Date: 17-12-2026  
Surface: Settings → Connectivity & offline → **Data & Diagnostics** (`#/settings/connectivity` · tab `data`)  
Status: **PASSED WITH LIMITATIONS**

Alignment-only redesign of the Data & Diagnostics tab to match the generated two-card reference. Other Register Settings tabs were not changed. Existing Tauri `storage_stats`, `clear_disposable_cache`, and `export_register_diagnostics` commands are unchanged. No production deploy.

## Component paths

| Named surface | Path |
|---|---|
| Tab host (wires tab only) | `apps/desktop/src/features/settings/ConnectivityOfflinePanel.tsx` |
| `DataDiagnosticsPage` + card kit | `apps/desktop/src/features/settings/registerSettings/DataDiagnosticsTab.tsx` |
| Barrel exports | `apps/desktop/src/features/settings/registerSettings/index.ts` |
| Shared Register Settings primitives | `apps/desktop/src/features/settings/registerSettings/registerSettingsUi.tsx` |
| Confirmation dialog | `apps/desktop/src/features/settings/settingsUi.tsx` → `SettingsConfirmationDialog` |
| Cache clear (Rust) | `apps/desktop/src-tauri/src/media_cache.rs` → `clear_disposable` |
| Diagnostics export (Rust) | `apps/desktop/src-tauri/src/lib.rs` → `export_register_diagnostics` (`secrets_included: false`) |

Named checklist components implemented in `DataDiagnosticsTab.tsx`:

`DataDiagnosticsPage`, `DataDiagnosticsHeader`, `DataDiagnosticsTabNavigation`, `DiagnosticsContentGrid`, `LocalStorageCard`, `StorageMetricRow`, `StorageStatusBadge`, `CacheMaintenanceAction`, `DiagnosticsCard`, `DiagnosticStatusRow`, `DiagnosticExportAction`, `SyncCenterNavigationAction`, `DiagnosticsConfirmationModal`, `DiagnosticsExportProgress`, `DiagnosticsResultState`.

Header/tab navigation remain the existing Connectivity page chrome + `RegisterSettingsTabs` (no duplicate nav).

## Alignment changes

| Before | After |
|---|---|
| Extra “Data & Diagnostics” page header card above content | Tab label is the header; content starts with the two cards |
| “Storage” / “Health” titles | “Local data & storage” / “Diagnostics” with matching descriptions |
| Key-value list without row icons or action column | Icon + label \| value (+ Clear Cache on disposable cache row) |
| “Pending queue size” mixing pending+rejected+conflicts | **Sync queue batches** = pending count only |
| Available/cache `0` could read as a real measurement | Free space `≤ 0` → **Not available**; unmeasured cache → **Not available** |
| Clear cache ran immediately | Confirmation modal with estimated cache size + safety copy |
| Export buried in Health actions; no Sync Center | **Export** in Diagnostics header; **Open Sync Center** at card footer |
| Printer status + failed sync refs duplicated here | Removed (owned by Printer and Synchronization tabs) |
| Ownership footnote under the grid | Secrets/cache safety stated once in card descriptions + confirm modal |
| Unequal card rhythm | `lg:grid-cols-2` + `items-stretch` + internal flex so cards share height |

## Redundant information removed

- Duplicate page-level “Data & Diagnostics” header (tab already selected).
- Printer configuration / failed sync refs (other tabs).
- Combined “pending queue size” that conflated queue depth with storage.
- Database budget progress bar (budget warning badge retained when usage &gt; 85%).
- Repeated Online/Offline / business / register identity (shell + page context).

## Cache safety evidence

- UI calls only `clearDisposableCache` → Rust `clear_disposable_cache` → `media_cache::clear_disposable`.
- Confirmation copy states pending sales, sync queues, inventory, and audit history are not deleted.
- Command result message always affirms sync queues / operational data were not touched.
- Clear Cache is disabled in non-Tauri (browser) preview; honest “desktop register shell” notice.

## Diagnostic redaction evidence

- Export uses `export_register_diagnostics` only.
- Payload sets `"secrets_included": false` and does not write passwords, PIN hashes, tokens, or private keys.
- UI lists that exclusion once under Diagnostics; success notice is shown only after `{ path }` returns from the command.

## Tests and results

```text
pnpm --filter @ai-pos/desktop exec tsc -p tsconfig.json --noEmit
→ exit 0

pnpm --filter @ai-pos/desktop exec vitest run \
  src/features/settings/registerSettings/dataDiagnosticsTab.test.tsx \
  src/features/settings/connectivityOfflinePanel.test.tsx --reporter=dot
→ Test Files  2 passed (2)
→ Tests       6 passed (6)

cargo test --manifest-path apps/desktop/src-tauri/Cargo.toml media_cache
→ test media_cache::tests::rejects_html_saved_as_a_photo ... ok
→ test media_cache::tests::names_a_product_webp_and_rejects_anything_else ... ok
→ 2 passed (cache naming rejects non-media paths; only disposable webp cache names are eligible)
```


Vitest coverage includes:

- Unavailable vs measured byte helpers (`Not available` vs `0 B`).
- Two-card markup, Clear Cache / Export / Open Sync Center labels.
- Absence of removed redundant fields (`Pending queue size`, failed sync refs, Online/Offline).
- Connectivity panel `initialTab="data"` smoke render.

## Before / after screenshots

| | |
|---|---|
| Reference (target) | Uploaded design attachment used for this pass (two equal cards: Local data & storage · Diagnostics) |
| Prior UI | Storage + Health key-value cards with page header and duplicate sync/printer rows |
| After | Implemented layout in POS; capture desktop screenshots at 100% / 125% / 150% / 200% zoom during manual QA |

## Outstanding limitations

- Manual zoom screenshots were not captured in-agent; layout uses rem + flex/grid only.
- Available disk space remains OS-probe dependent (Windows `GetDiskFreeSpaceExW`; non-Windows currently unmeasurable → **Not available**).
- Browser preview cannot run Tauri storage/export commands (desktop-only states retained).
- No second diagnostics service or alternate Sync Center UI was added.
