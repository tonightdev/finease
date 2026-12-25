"use client";

import { useAppear } from "@/lib/motion";

/** A figure that counts up to its value when it appears. */
export function CountUp({
  value,
  format,
}: {
  value: number;
  format: (value: number) => string;
}) {
  const progress = useAppear();
  return <>{format(progress === 1 ? value : value * progress)}</>;
}
