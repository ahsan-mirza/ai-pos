# Conflict resolution

AxizPOS syncs events through `sync_queue` and `POST /api/v1/sync/push`. It does not merge whole SQLite rows, and it does not use CRDTs or last-write-wins for money, stock, or closed orders.

## Per-entity policy

| Entity | Rule |
| --- | --- |
| Sales and payments | Append-only. The same idempotency key with the same payload is `duplicate`. A changed payload is `409 idempotency_conflict`. A closed sale is not updated. |
| Open orders | Lines merge by line id while the server ticket is `OPEN`. If the ticket is no longer open, the event is `422 sync_rejected` and the original payload is kept. Lines are not added to a paid or voided ticket. |
| Stock | Movement events only. A shortfall is `422 sync_rejected`. On-hand quantity is not rewritten and negative stock is not allowed. Both tills may have reduced local stock while offline; the later upload stays rejected for a manager. |
| Floor plan | Dining areas and tables carry a `revision`. An update must send the revision it read. A mismatch is `409` with the current server row. The till keeps the local layout as `conflict`. The next pull skips pending and conflict rows. |
| Customers | Registers create customers and do not edit them. |
| Tax, finance, and security settings | Server-owned. No last-write-wins. |

## Stock shortfall

A rejected stock sale stays in Sync Center under Needs attention. The server message is `Insufficient stock.` Retrying the same payload fails again until a manager corrects stock or discards the sale. The register does not absorb the shortfall by changing `inventory_levels`.

## What this does not do

- CRDTs, hybrid logical clocks, or a version column on every SQLite table
- Last-write-wins for stock, money, or closed orders
- Negative stock
- Turning the current open-tab line merge into a manager review flow
