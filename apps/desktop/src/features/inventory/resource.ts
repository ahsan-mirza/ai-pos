import { formatMoney } from "@ai-pos/shared-types";
import { useCallback, useEffect, useRef, useState } from "react";
import { beginRequest } from "../../components/shell/posControls";
import { activeStore } from "../checkout/currency";
import { inventoryError } from "./api";

export function money(cents: number): string {
  return formatMoney(cents, activeStore().currency || "USD");
}

export function cents(value: string): number {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0) return 0;
  return Math.round(amount * 100);
}

export function useResource<T>(load: () => Promise<T>, enabled = true) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(enabled);
  const gate = useRef({ current: 0 });
  const reload = useCallback(() => {
    const current = beginRequest(gate.current);
    setLoading(true);
    setError(null);
    load()
      .then((value) => {
        if (!current()) return;
        setData(value);
      })
      .catch((caught) => {
        if (!current()) return;
        setError(inventoryError(caught, "Could not load this list."));
      })
      .finally(() => {
        if (current()) setLoading(false);
      });
  }, [load]);
  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }
    reload();
  }, [enabled, reload]);
  return { data, error, loading, reload, setError };
}
