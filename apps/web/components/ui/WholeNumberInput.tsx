"use client";

import { useState } from "react";
import { Input, type InputProps } from "@/components/ui/Input";

interface WholeNumberInputProps extends Omit<
  InputProps,
  "value" | "onChange" | "min" | "max" | "type"
> {
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
}

/**
 * A whole number between two limits, such as a day or a percentage. It can be
 * emptied while typing; leaving it empty brings back the last number.
 */
export function WholeNumberInput({
  value,
  onChange,
  min,
  max,
  ...props
}: WholeNumberInputProps) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <Input
      {...props}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      maxLength={String(max).length}
      value={draft ?? String(value)}
      onChange={(e) => {
        const text = e.target.value.replace(/\D/g, "");
        setDraft(text);
        const number = Number(text);
        if (text && number >= min && number <= max) onChange(number);
      }}
      onBlur={() => {
        if (draft) onChange(Math.min(max, Math.max(min, Number(draft))));
        setDraft(null);
      }}
    />
  );
}
