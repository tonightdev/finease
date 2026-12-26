"use client";

import { type ReactNode, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import type { LucideIcon } from "lucide-react";
import {
  CalendarCheck,
  CalendarHeart,
  Landmark,
  Share2,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import toast from "react-hot-toast";
import type { AppDispatch, RootState } from "@/store";
import { closeModal } from "@/store/slices/uiSlice";
import { changeInPercent } from "@/lib/recap";
import { type RecapPicture, shareRecap } from "@/lib/recapImage";
import { CARD_STYLE } from "@/lib/cardColors";
import { useMoney } from "@/lib/useMoney";
import { useWealth } from "@/lib/useWealth";
import { useWealthData } from "@/lib/useWealthData";
import { cn, formatDate } from "@/lib/utils";
import { reviewYear, yearReview, type YearReview } from "@/lib/yearReview";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { EmptyNote } from "@/components/wealth/Panel";

/** The year in a few cards to swipe through. */
export function YearReviewModal() {
  const dispatch = useDispatch<AppDispatch>();
  const isOpen = useSelector((s: RootState) => s.ui.modals.isYearReviewOpen);
  if (!isOpen) return null;
  return <Review onClose={() => dispatch(closeModal("isYearReviewOpen"))} />;
}

function Review({ onClose }: { onClose: () => void }) {
  // It can be opened from any page, also before Home was visited.
  useWealthData();
  const { live, history, startDay } = useWealth();
  const year = reviewYear(live.time);
  const review = yearReview(history, live, startDay, year);
  const title = `Your ${year}`;
  if (!review) {
    return (
      <Modal isOpen onClose={onClose} title={title} maxWidth="max-w-sm">
        <EmptyNote>There is no monthly update in {year} to look at.</EmptyNote>
      </Modal>
    );
  }
  return <Cards review={review} title={title} onClose={onClose} />;
}

interface Card {
  icon: LucideIcon;
  label: string;
  value: string;
  detail: string;
}

const monthOf = (time: number) =>
  new Date(time).toLocaleDateString("en-IN", { month: "long" });
const monthsText = (count: number) =>
  count === 1 ? "1 month" : `${count} months`;

function Cards({
  review,
  title,
  onClose,
}: {
  review: YearReview;
  title: string;
  onClose: () => void;
}) {
  const money = useMoney();
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [sharing, setSharing] = useState(false);

  const cards: Card[] = [
    {
      icon: Sparkles,
      label: review.change < 0 ? "Your net worth fell by" : "You grew by",
      value: money.short(Math.abs(review.change)),
      detail: review.since
        ? `Since ${formatDate(review.since)}, now ${money.short(review.to)}`
        : `From ${money.short(review.from)} to ${money.short(review.to)}`,
    },
  ];
  const facts: RecapPicture["facts"] = [];
  if (review.bestMonth) {
    const month = monthOf(review.bestMonth.start);
    cards.push({
      icon: CalendarHeart,
      label: "Your best month",
      value: month,
      detail: `${money.shortChange(review.bestMonth.change)} in one month`,
    });
    facts.push({ label: "Best month", value: month });
  }
  if (review.best) {
    const { name, delta, rate } = review.best;
    cards.push({
      icon: TrendingUp,
      label: "Your best investment",
      value: money.shortChange(delta),
      detail: name,
    });
    facts.push({
      label: "Best investment",
      value: rate === null ? "Up" : changeInPercent(100, rate),
    });
  }
  if (review.debtPaid >= 1) {
    cards.push({
      icon: Landmark,
      label: "You paid off",
      value: money.short(review.debtPaid),
      detail: `${money.short(review.debtFrom - review.debtPaid)} still owed`,
    });
    facts.push({
      label: "Debt",
      value: changeInPercent(review.debtFrom, -review.debtPaid),
    });
  }
  cards.push({
    icon: CalendarCheck,
    label: "Your longest streak",
    value: monthsText(review.streak),
    detail: `Updated in ${review.updated} of 12 months`,
  });
  facts.push({ label: "Longest streak", value: monthsText(review.streak) });

  const last = index >= cards.length - 1;
  const go = (to: number) => {
    const box = track.current;
    box?.scrollTo({ left: to * box.clientWidth, behavior: "smooth" });
  };

  const share = async () => {
    setSharing(true);
    try {
      const done = await shareRecap({
        month: String(review.year),
        headline: changeInPercent(review.from, review.change),
        caption: review.since
          ? `Net worth since ${monthOf(review.since)}`
          : "Net worth this year",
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
      title={title}
      maxWidth="max-w-sm"
      footer={
        <div className="space-y-2">
          <div className="flex gap-3">
            <Button
              variant="secondary"
              disabled={index === 0}
              onClick={() => go(index - 1)}
              className="flex-1"
            >
              Back
            </Button>
            {last ? (
              <Button
                onClick={share}
                isLoading={sharing}
                className="flex-[2]"
                leftIcon={<Share2 className="size-4" />}
              >
                Share
              </Button>
            ) : (
              <Button onClick={() => go(index + 1)} className="flex-[2]">
                Next
              </Button>
            )}
          </div>
          <p className="text-center text-xs text-slate-500 dark:text-slate-400">
            {last ? "Only percentages, no amounts" : "Swipe or tap Next"}
          </p>
        </div>
      }
    >
      <div
        ref={track}
        role="group"
        aria-label={`${title} in ${cards.length} cards`}
        tabIndex={0}
        onScroll={(e) => {
          const { scrollLeft, clientWidth } = e.currentTarget;
          setIndex(Math.round(scrollLeft / Math.max(1, clientWidth)));
        }}
        style={CARD_STYLE}
        className="scrollbar-none flex snap-x snap-mandatory overflow-x-auto rounded-2xl text-white outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        {cards.map((card) => (
          <Slide key={card.label} {...card} />
        ))}
      </div>
      <div aria-hidden className="mt-3 flex justify-center gap-1.5">
        {cards.map((card, i) => (
          <span
            key={card.label}
            className={cn(
              "h-1.5 rounded-full transition-all",
              i === index ? "w-5 bg-primary" : "w-1.5 bg-[var(--chart-grid)]",
            )}
          />
        ))}
      </div>
    </Modal>
  );
}

function Slide({ icon: Icon, label, value, detail }: Card): ReactNode {
  return (
    <div className="flex h-64 w-full shrink-0 snap-center snap-always flex-col items-center justify-center px-5 text-center">
      <span
        aria-hidden
        className="flex size-14 items-center justify-center rounded-2xl bg-white/15"
      >
        <Icon className="size-7" />
      </span>
      <p className="mt-4 text-sm text-white/85">{label}</p>
      <p className="mt-1 text-3xl font-bold tracking-tight">{value}</p>
      <p className="mt-2 line-clamp-2 max-w-full text-[13px] break-words text-white/85">
        {detail}
      </p>
    </div>
  );
}
