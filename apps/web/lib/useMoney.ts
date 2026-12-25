import { useMemo } from "react";
import { useSelector } from "react-redux";
import type { RootState } from "@/store";
import { compactRupees, rupees } from "@/lib/utils";

const HIDDEN = "*****";

/** Money as text. Redraws, and hides amounts, when ghost mode is switched. */
export function useMoney() {
  const hidden = useSelector((state: RootState) => state.ui.ghostMode);
  return useMemo(() => {
    const full = (amount: number) =>
      hidden ? HIDDEN : rupees(Math.round(amount) || 0);
    const short = (amount: number) => (hidden ? HIDDEN : compactRupees(amount));
    const plus = (amount: number, text: string) =>
      amount > 0 && !hidden ? `+${text}` : text;
    return {
      hidden,
      /** ₹12,34,567 */
      full,
      /** ₹12.35L */
      short,
      /** ₹2Cr, for round amounts */
      round: (amount: number) => short(amount).replace(/\.0+(?=\D|$)/, ""),
      /** In full, unless it is too long for half a phone screen. */
      fit: (amount: number) =>
        Math.abs(amount) >= 10_00_00_000 ? short(amount) : full(amount),
      /** +₹12,34,567 */
      change: (amount: number) => plus(amount, full(amount)),
      /** +₹12.35L */
      shortChange: (amount: number) => plus(amount, short(amount)),
    };
  }, [hidden]);
}

export function percent(part: number, whole: number): string {
  if (whole === 0) return "0%";
  const value = (part / Math.abs(whole)) * 100;
  const size = Math.abs(value);
  if (size === 0) return "0%";
  if (size < 0.1) return "<0.1%";
  return `${value.toFixed(size >= 10 ? 0 : 1)}%`;
}
