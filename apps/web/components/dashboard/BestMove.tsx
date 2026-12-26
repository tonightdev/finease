"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Lightbulb,
  Sprout,
} from "lucide-react";
import type { Move } from "@/lib/bestMove";
import { cn } from "@/lib/utils";
import { TONES } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { buttonLink, Panel } from "@/components/wealth/Panel";

const LEVELS = {
  urgent: { icon: AlertTriangle, tone: TONES.rose, label: "Do this first" },
  better: { icon: Lightbulb, tone: TONES.amber, label: "Good next step" },
  grow: { icon: Sprout, tone: TONES.green, label: "Grow your money" },
};

/** One thing to do now, and why. */
export function BestMove({
  moves,
  onUpdate,
}: {
  moves: Move[];
  onUpdate: () => void;
}) {
  const [index, setIndex] = useState(0);
  const at = index < moves.length ? index : 0;
  const move = moves[at];
  const level = move ? LEVELS[move.level] : null;
  const Icon = level?.icon ?? CheckCircle2;

  return (
    <Panel
      title="Best move"
      info="Follows from your balances, plan, bills and loans. It is a guide, not financial advice."
      action={
        moves.length > 1 ? (
          <button
            type="button"
            onClick={() => setIndex((at + 1) % moves.length)}
            className="-my-2 -mr-2 inline-flex min-h-10 cursor-pointer items-center gap-0.5 rounded-lg px-2 text-[13px] font-semibold whitespace-nowrap text-primary hover:bg-primary/5"
          >
            {at + 1} of {moves.length}
            <span className="sr-only">, show the next one</span>
            <ChevronRight aria-hidden className="size-3.5" />
          </button>
        ) : undefined
      }
    >
      <div className="flex flex-1 items-start gap-3" aria-live="polite">
        <span
          aria-hidden
          className={cn(
            "flex size-11 shrink-0 items-center justify-center rounded-xl",
            level?.tone ?? TONES.green,
          )}
        >
          <Icon className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {level?.label ?? "All good"}
          </p>
          <p className="text-base leading-snug font-bold tracking-tight break-words text-slate-900 dark:text-white">
            {move?.title ?? "Nothing to do now"}
          </p>
          <p className="mt-0.5 text-[13px] leading-snug break-words text-slate-600 dark:text-slate-300">
            {move?.reason ?? "Your balances, plan and bills look fine."}
          </p>
        </div>
      </div>
      {move && (
        <div className="mt-3">
          {move.href ? (
            <Link
              href={move.href}
              className={cn(buttonLink, "w-full justify-center")}
            >
              {move.button}
            </Link>
          ) : (
            <Button size="sm" onClick={onUpdate} className="w-full">
              {move.button}
            </Button>
          )}
        </div>
      )}
    </Panel>
  );
}
