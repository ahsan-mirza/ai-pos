# Printer & drawer universal acceptance (Connectivity tab)

Date: 09-12-2026

Status: **PASSED WITH LIMITATIONS** (software). Physical thermal paper and drawer solenoid: **NOT RUN**.

Nothing was deployed to production.

## Scope

Unified **Settings → Connectivity & Offline → Printer & Drawer** in `apps/desktop`.

Locked decisions for this pass:

- Standalone cash drawer: UI + diagnostics only; pulses refused until a verified controller exists.
- Physical evidence: Windows queue discovery / GDI software path only. MTP-3 / thermal / drawer open not observed on this machine.

## Transport coverage

| Transport | Software path | This pass |
|---|---|---|
| Windows queue + GDI | `printer_gdi` / `select_output` forces GDI for native / EMF / XPS / unverified candidates | Exercised via unit tests + discovery listing |
| Windows RAW ESC/POS | Only when profile/driver verifies ESC/POS and not `expects_rendered_job` | Unit coverage; save refuses ESC/POS on native Windows drivers |
| USB via spooler | Same as Windows queue | Discovery |
| Network TCP :9100 | `send_tcp` | Existing tests; live network printer **NOT RUN** |
| Bluetooth Classic COM | List + serial write path | List path; physical **NOT RUN** |
| Serial COM | Windows registry ports | List path; drawer kick refused |
| BLE / vendor SDK | Stub errors | Correctly refused |
| System print dialog | `transport === "none"` → browser/system dialog | Unchanged |
| Independent drawer controller | `drawer_manager` empty verified set | Configure UI; kick blocked |

## Diagnostics

- Probe shows status, driver, port, print transport, last communication, last error.
- Drawer shows connection mode, voltage, pin, last kick attempt/error, open/closed Not reported.
- Test receipt rendering refreshes the settings-only sample preview (no sale, no kick).
- Test print and Test drawer kick use the shared print / `plan_drawer_kick` services.
- Redacted register diagnostics export excludes passwords, PIN hashes, tokens, and private keys.

## Physical evidence

| Check | Result |
|---|---|
| Queue submission alone counts as printed | **Forbidden** — docs and UI still require physical verification language |
| MTP-3 paper output | **NOT RUN** |
| Drawer solenoid open | **NOT RUN** |
| Office / PDF / OneNote queues | May appear in discovery; treated unsupported or GDI candidate — not marked as receipt printers |

## Related docs

- `BLANK-RECEIPT-PRINTING-ROOT-CAUSE-AND-FIX.md`
- `MANUAL-AND-SALE-DRAWER-KICK-CONSISTENCY-ACCEPTANCE.md`
- `AXIZPOS-CASH-DRAWER-INDEPENDENT-CONNECTION-ACCEPTANCE.md`
- `docs/settings/SETTINGS-COMPACT-REDESIGN-AND-FUNCTIONAL-ACCEPTANCE.md` (unified Connectivity screen)

## Automated evidence

| Suite | Result |
|---|---|
| `cargo test --lib printer::` | 27 passed |
| `cargo test --lib connectivity::` | 1 passed |
| `cargo test --lib media_cache::` | 2 passed |
| Desktop Vitest routes / overview / connectivity panel | 16 passed |
| `pnpm exec tsc -p tsconfig.json --noEmit` | exit 0 |

Physical thermal and drawer: **NOT RUN**.
