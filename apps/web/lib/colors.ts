import type { CSSProperties } from "react";
import type { Tone } from "@/components/ui/Badge";

/**
 * What each colour means, the same on every page.
 * Blue: buttons and what is selected. Green: good or reached. Amber: take care.
 * Rose: a problem, or deleting. The parts of a budget have their own colours.
 */
export const PLAN_COLORS = {
  income: { color: "var(--chart-1)", tone: "blue" },
  needs: { color: "var(--chart-4)", tone: "amber" },
  wants: { color: "var(--chart-5)", tone: "pink" },
  savings: { color: "var(--chart-6)", tone: "violet" },
  left: { color: "var(--chart-3)", tone: "green" },
  other: { color: "var(--chart-text)", tone: "slate" },
} as const satisfies Record<string, { color: string; tone: Tone }>;

/** Fills a `.slider` up to its value, from 0 to 100. */
export const sliderStyle = (percent: number, color = "var(--color-primary)") =>
  ({ "--fill": `${percent}%`, "--slider": color }) as CSSProperties;
