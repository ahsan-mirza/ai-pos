/**
 * Integration with the existing KDS live WebSocket client (`live.ts`).
 * The board mounts `listenForStation` and routes frames through this contract so
 * Kitchen ↔ POS stays on one transport — no duplicate event bus.
 */
export type { KitchenLiveEvent } from "./live";
export { listenForStation } from "./live";
