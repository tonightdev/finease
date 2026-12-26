"use client";

import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import type { LucideIcon } from "lucide-react";
import {
  ChevronLeft,
  ChevronRight,
  Landmark,
  PiggyBank,
  Share2,
  TrendingUp,
} from "lucide-react";
import toast from "react-hot-toast";
import type { AppDispatch, RootState } from "@/store";
import { closeModal } from "@/store/slices/uiSlice";
import { keptShare } from "@/lib/motivation";
import { changeInPercent, monthRecap } from "@/lib/recap";
import { type RecapPicture, shareRecap } from "@/lib/recapImage";
import { CARD_STYLE } from "@/lib/cardColors";
import { useMoney } from "@/lib/useMoney";
import { useWealth } from "@/lib/useWealth";
import { useWealthData } from "@/lib/useWealthData";
import { Button } from "@/components/ui/Button";
import { CountUp } from "@/components/ui/CountUp";
import { Modal } from "@/components/ui/Modal";
import { EmptyNote } from "@/components/wealth/Panel";

/** One month on one card, with a picture to share that shows no amounts. */
export function RecapModal() {
  const dispatch = useDispatch<AppDispatch>();
  const isOpen = useSelector((s: RootState) => s.ui.modals.isRecapOpen);
  if (!isOpen) return null;
  return <RecapCard onClose={() => dispatch(closeModal("isRecapOpen"))} />;
}

function RecapCard({ onClose }: { onClose: () => void }) {
  const money = useMoney();
  // It can be opened from any page, also before Home was visited.
  useWealthData();
  const { live, history, plan, startDay } = useWealth();
  const [picked, setPicked] = useState<number | null>(null);
  const [sharing, setSharing] = useState(false);

  const at = (offset: number) => monthRecap(history, live, startDay, offset);
  // Early in a month there is little to tell, so start with the last one.
  const offset = picked ?? (at(0)?.updates === 0 && at(-1) ? -1 : 0);
  const recap = at(offset);
  const kept = keptShare(plan);

  if (!recap) {
    return (
      <Modal isOpen onClose={onClose} title="Monthly recap" maxWidth="max-w-sm">
        <EmptyNote>
          Your recap starts after your first monthly update.
        </EmptyNote>
      </Modal>
    );
  }

  const month = new Date(recap.start).toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });
  const change = Math.round(recap.change);
  const debt = Math.round(recap.debtPaid);
  const keptText = kept === null ? "Not known" : `${Math.round(kept)}%`;
  const debtLabel = debt < 0 ? "New debt" : "Debt paid off";

  const share = async () => {
    setSharing(true);
    const facts: RecapPicture["facts"] = [];
    if (recap.best) {
      facts.push({
        label: "Best investment",
        value:
          recap.best.rate === null
            ? "Up"
            : changeInPercent(100, recap.best.rate),
      });
    }
    if (debt > 0) {
      facts.push({
        label: "Debt",
        value: changeInPercent(recap.debtFrom, -debt),
      });
    }
    if (kept !== null)
      facts.push({ label: "Income kept (plan)", value: keptText });
    try {
      const done = await shareRecap({
        month,
        headline: changeInPercent(recap.from, change),
        caption: "Net worth this month",
        facts,
      });
      if (done === "saved") toast.success("Picture saved");
    } catch {
      toast.error("Could not make the picture");
    } finally {
      setSharing(false);
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Monthly recap"
      maxWidth="max-w-sm"
      footer={
        <div className="space-y-2">
          <Button
            onClick={share}
            isLoading={sharing}
            className="w-full"
            leftIcon={<Share2 className="size-4" />}
          >
            Share as picture
          </Button>
          <p className="text-center text-xs text-slate-500 dark:text-slate-400">
            Only percentages, no amounts
          </p>
        </div>
      }
    >
      <div
        style={CARD_STYLE}
        className="relative overflow-hidden rounded-2xl p-4 text-white"
      >
        <span
          aria-hidden
          className="absolute -top-14 -right-12 size-40 rounded-full bg-white/7"
        />
        <div className="relative flex items-center justify-between">
          <Step
            icon={ChevronLeft}
            label="Earlier month"
            disabled={!at(offset - 1)}
            onClick={() => setPicked(offset - 1)}
          />
          <p className="text-sm font-semibold">{month}</p>
          <Step
            icon={ChevronRight}
            label="Later month"
            disabled={offset === 0}
            onClick={() => setPicked(offset + 1)}
          />
        </div>
        <div className="relative py-4 text-center">
          <p className="text-3xl font-bold tracking-tight whitespace-nowrap tabular-nums">
            {change === 0 ? (
              "No change"
            ) : (
              <CountUp key={offset} value={change} format={money.shortChange} />
            )}
          </p>
          <p className="mt-1 text-[13px] text-white/85">
            Net worth {money.fit(recap.to)}
          </p>
        </div>
        <dl className="relative space-y-2">
          <Fact
            icon={TrendingUp}
            label="Best investment"
            detail={recap.best?.name}
            value={recap.best ? money.shortChange(recap.best.delta) : "None up"}
          />
          <Fact
            icon={Landmark}
            label={debtLabel}
            value={debt === 0 ? "No change" : money.short(Math.abs(debt))}
          />
          <Fact
            icon={PiggyBank}
            label="Income kept"
            detail="From your plan"
            value={keptText}
          />
        </dl>
      </div>
    </Modal>
  );
}

function Step({
  icon: Icon,
  label,
  disabled,
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="flex size-10 cursor-pointer items-center justify-center rounded-xl bg-white/12 hover:bg-white/20 disabled:cursor-default disabled:opacity-35"
    >
      <Icon aria-hidden className="size-5" />
    </button>
  );
}

function Fact({
  icon: Icon,
  label,
  detail,
  value,
}: {
  icon: LucideIcon;
  label: string;
  detail?: string;
  value: string;
}) {
  return (
    <div className="flex min-h-12 items-center gap-3 rounded-xl bg-white/12 px-3 py-2">
      <Icon aria-hidden className="size-5 shrink-0 text-white/85" />
      <dt className="min-w-0 flex-1 text-[13px]">
        {label}
        {detail && (
          <span className="block truncate text-xs text-white/80">{detail}</span>
        )}
      </dt>
      <dd className="shrink-0 text-sm font-bold whitespace-nowrap tabular-nums">
        {value}
      </dd>
    </div>
  );
}
