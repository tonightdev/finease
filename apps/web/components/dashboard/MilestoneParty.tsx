"use client";

import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Trophy } from "lucide-react";
import type { RootState } from "@/store";
import { takeMilestone } from "@/lib/milestoneSeen";
import { useMoney } from "@/lib/useMoney";
import { useAuth } from "@/components/auth/AuthProvider";
import { PartyModal } from "@/components/ui/PartyModal";

/** Celebrates a milestone that was reached since the last visit to Home. */
export function MilestoneParty({ worth }: { worth: number }) {
  const { user } = useAuth();
  const money = useMoney();
  // The monthly update shows a new milestone in its own summary.
  const updating = useSelector((s: RootState) => s.ui.modals.isWealthPulseOpen);
  const loaded = useSelector((s: RootState) => !!s.accounts.lastFetched);
  const [step, setStep] = useState<number | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const uid = user?.uid;

  useEffect(() => {
    if (updating || !loaded) return;
    const timer = setTimeout(() => {
      const reached = takeMilestone(uid, worth);
      if (reached === null) return;
      setStep(reached);
      setIsOpen(true);
    }, 600);
    return () => clearTimeout(timer);
  }, [uid, worth, updating, loaded]);

  return (
    <PartyModal
      isOpen={isOpen}
      onClose={() => setIsOpen(false)}
      icon={Trophy}
      title="New milestone!"
    >
      {money.hidden || step === null
        ? "Your net worth passed a new milestone."
        : `Your net worth passed ${money.round(step)}.`}
    </PartyModal>
  );
}
