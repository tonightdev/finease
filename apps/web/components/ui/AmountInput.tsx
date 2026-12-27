"use client";

import React, { useRef, useEffect } from "react";
import { cn } from "@/lib/utils";
import { MAX_AMOUNT } from "@/lib/validation";

interface AmountInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  autoFocus?: boolean;
  /** Read out by screen readers when there is no visible label. */
  label?: string;
  /** Refuses a minus sign. */
  positive?: boolean;
  /** Digits only, such as a day of the month. */
  whole?: boolean;
}

export function AmountInput({
  value,
  onChange,
  placeholder,
  className,
  disabled,
  autoFocus,
  label,
  positive,
  whole,
}: AmountInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  // Prevent scroll change
  useEffect(() => {
    const handleWheel = (e: WheelEvent) => {
      if (document.activeElement === inputRef.current) {
        e.preventDefault();
      }
    };

    const input = inputRef.current;
    if (input) {
      input.addEventListener("wheel", handleWheel, { passive: false });
    }
    return () => {
      if (input) {
        input.removeEventListener("wheel", handleWheel);
      }
    };
  }, []);

  const formatWithCommas = (val: string) => {
    if (!val) return "";
    const sign = val.startsWith("-") ? "-" : "";
    const parts = val.slice(sign.length).split(".");
    let lastThree = parts[0]!.substring(parts[0]!.length - 3);
    const otherNumbers = parts[0]!.substring(0, parts[0]!.length - 3);
    if (otherNumbers !== "") lastThree = "," + lastThree;
    parts[0] = otherNumbers.replace(/\B(?=(\d{2})+(?!\d))/g, ",") + lastThree;
    return sign + parts.join(".");
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/[,₹\s]/g, "");
    if (positive && raw.startsWith("-")) return;
    if (whole && !/^\d*$/.test(raw)) return;
    // More digits than the app can save are not taken.
    if (Math.abs(Number(raw)) > MAX_AMOUNT) return;
    if (/^-?\d*\.?\d*$/.test(raw)) {
      onChange(raw);
    }
  };

  return (
    <input
      ref={inputRef}
      type="text"
      inputMode={whole ? "numeric" : "decimal"}
      aria-label={label}
      autoComplete="off"
      value={formatWithCommas(value)}
      onChange={handleChange}
      placeholder={placeholder}
      disabled={disabled}
      autoFocus={autoFocus}
      onKeyDown={(e) => {
        if (e.key === "ArrowUp" || e.key === "ArrowDown") {
          e.preventDefault();
        }
      }}
      className={cn(
        "h-11 w-full tabular-nums rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-900 transition-colors focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/10 dark:bg-slate-950 dark:text-white placeholder:font-normal placeholder:text-slate-400 dark:placeholder:text-slate-500",
        className,
      )}
    />
  );
}
