import { cleanCode } from "@ai-pos/shared-types";
import { useState } from "react";

/** "Cold drinks" -> "COLD-DRINKS". Same rule as the business portal. */
export function codeFromName(name: string, maxLength = 32): string {
  return name
    .toUpperCase()
    .trim()
    .replace(/[^A-Z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, maxLength)
    .replace(/-$/, "");
}

/** Code follows the name until the user types one. A saved code is left alone when the name changes. */
export function useAutoCode(name: string, initial = "", maxLength = 32) {
  const [typed, setTyped] = useState(initial);
  const [isCodeManuallyEdited, setManual] = useState(initial !== "");
  const code = isCodeManuallyEdited ? typed : codeFromName(name, maxLength);
  const setCode = (value: string) => {
    const next = cleanCode(value, maxLength);
    setTyped(next);
    setManual(next !== "");
  };
  return { code, setCode, isCodeManuallyEdited };
}

/** Category and brand names use the same limits as the portal form. */
export function catalogNameError(name: string): string | null {
  const trimmed = name.trim();
  if (trimmed.length < 2) return "Names need at least 2 characters.";
  if (trimmed.length > 80) return "Names can be at most 80 characters.";
  return null;
}
