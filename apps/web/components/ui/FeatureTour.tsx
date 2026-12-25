"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/Button";
import {
  Sparkles,
  ShieldCheck,
  Target,
  TrendingUp,
  Compass,
  Activity,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";

interface TourStep {
  title: string;
  description: string;
  icon: React.ReactNode;
  selector?: string; // For highlighting elements later if needed
}

export function FeatureTour() {
  const { user, updateProfile } = useAuth();
  const [isVisible, setIsVisible] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);

  useEffect(() => {
    // Show tour if user is logged in and hasn't onboarded yet
    if (user && user.hasOnboarded === false) {
      setIsVisible(true);
    }
  }, [user]);

  const steps: TourStep[] = [
    {
      title: "Welcome to FinEase",
      description:
        "See everything you own and owe in one place. Here is a quick look at the main parts.",
      icon: <Sparkles className="size-8" />,
    },
    {
      title: "Monthly update",
      description:
        "Once a month, type in your current balances. It takes about a minute, and every chart in the app is built from it.",
      icon: <Activity className="size-8" />,
    },
    {
      title: "Dashboard",
      description:
        "Your net worth, what changed since the last update, bills coming up and a short health check.",
      icon: <Compass className="size-8" />,
    },
    {
      title: "Portfolio and reports",
      description:
        "Portfolio holds your investments, loans and property. Reports shows how they grew and what drove the change.",
      icon: <TrendingUp className="size-8" />,
    },
    {
      title: "Plans and strategies",
      description:
        "Set goals and renewal dates in Plans. Add your monthly income and spending in Strategies.",
      icon: <Target className="size-8" />,
    },
    {
      title: "Privacy",
      description:
        "Lock the app with your fingerprint, face or a PIN in Settings, and hide all amounts with one tap on the eye.",
      icon: <ShieldCheck className="size-8" />,
    },
  ];

  const handleComplete = () => {
    setIsVisible(false);
    // If this fails the tour simply shows again next time.
    updateProfile({ hasOnboarded: true }).catch(() => {});
  };

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      handleComplete();
    }
  };

  const handlePrev = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  if (!isVisible) return null;

  return (
    <AnimatePresence>
      <div className="popup-layer z-[2000] bg-slate-950/60">
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Welcome tour"
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="popup max-w-sm text-center"
        >
          <div className="popup-body p-5 sm:p-6">
            <button
              type="button"
              onClick={handleComplete}
              className="absolute top-2 right-2 h-9 cursor-pointer rounded-lg px-3 text-[13px] font-semibold text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/5"
            >
              Skip
            </button>
            <div className="mx-auto mt-6 flex size-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              {steps[currentStep]?.icon}
            </div>
            <div className="mt-4 min-h-32">
              <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                {steps[currentStep]?.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {steps[currentStep]?.description}
              </p>
            </div>
            <div className="my-4 flex justify-center gap-1.5">
              {steps.map((_, i) => (
                <span
                  key={i}
                  className={`h-1.5 rounded-full ${i === currentStep ? "w-5 bg-primary" : "w-1.5 bg-slate-300 dark:bg-white/20"}`}
                />
              ))}
            </div>
            <div className="flex gap-3">
              {currentStep > 0 && (
                <Button
                  variant="secondary"
                  onClick={handlePrev}
                  className="flex-1"
                >
                  Back
                </Button>
              )}
              <Button onClick={handleNext} className="flex-1">
                {currentStep === steps.length - 1 ? "Start" : "Next"}
              </Button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
