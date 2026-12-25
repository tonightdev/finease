"use client";

import { useEffect, useState, useCallback } from "react";
import { usePathname } from "next/navigation";
import { Download } from "lucide-react";
import { Button } from "./Button";
import { motion, AnimatePresence } from "framer-motion";
import { haptics } from "@/lib/haptics";

interface NavigatorStandalone extends Navigator {
  standalone?: boolean;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const STORAGE_KEY = "finease_pwa_install_dismissed";

const checkIsDismissed = (): boolean => {
  if (typeof window === "undefined") return false;
  try {
    return (
      localStorage.getItem(STORAGE_KEY) === "true" ||
      Boolean(localStorage.getItem("pwa-guide-dismissal"))
    );
  } catch {
    return false;
  }
};

export function PWAInstallGuide() {
  const pathname = usePathname();
  const [show, setShow] = useState(false);
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [platform, setPlatform] = useState<"ios" | "android" | "other" | null>(
    null,
  );

  // Hide immediately whenever route changes if dismissed
  useEffect(() => {
    if (checkIsDismissed()) {
      setShow(false);
    }
  }, [pathname]);

  useEffect(() => {
    // If user previously closed or dismissed the guide, do not show
    if (checkIsDismissed()) {
      setShow(false);
      return;
    }

    // Check if already installed in standalone mode
    const nav = window.navigator as NavigatorStandalone;
    const isPWA =
      window.matchMedia("(display-mode: standalone)").matches ||
      !!nav.standalone ||
      document.referrer.includes("android-app://");

    if (isPWA) {
      setShow(false);
      try {
        localStorage.setItem(STORAGE_KEY, "true");
      } catch {
        // Ignore storage errors
      }
      return;
    }

    // Capture standard PWA install prompt on Android / Chromium
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      // Double check dismissal before showing
      if (checkIsDismissed()) {
        setShow(false);
        return;
      }
      setPlatform("android");
      setShow(true);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);

    // Detect platform for manual instructions if prompt not fired yet
    const timer = setTimeout(() => {
      if (checkIsDismissed()) return;

      const ua = window.navigator.userAgent.toLowerCase();
      if (/iphone|ipad|ipod/.test(ua)) {
        setPlatform("ios");
        setShow(true);
      } else if (/android/.test(ua)) {
        setPlatform("android");
        setShow(true);
      }
    }, 1500);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      clearTimeout(timer);
    };
  }, []);

  const handleDismiss = useCallback(() => {
    haptics.tick();
    setShow(false);
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(STORAGE_KEY, "true");
      } catch {
        // Ignore storage quota error
      }
    }
  }, []);

  const handleInstallClick = useCallback(async () => {
    haptics.impact();
    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        setShow(false);
        if (typeof window !== "undefined") {
          try {
            localStorage.setItem(STORAGE_KEY, "true");
          } catch {
            // Ignore
          }
        }
        if (choice.outcome === "accepted") {
          haptics.success();
        }
      } catch {
        // Fallback to manual guide
      }
    }
  }, [deferredPrompt]);

  if (!platform && !deferredPrompt) return null;

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 20 }}
          className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+5rem)] z-[60] mx-auto max-w-sm rounded-2xl border border-slate-200 bg-white p-4 shadow-xl lg:right-6 lg:bottom-6 lg:left-auto dark:border-white/10 dark:bg-slate-900"
        >
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary dark:text-blue-400">
              <Download aria-hidden className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Install FinEase
              </h3>
              <p className="mt-0.5 text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">
                {deferredPrompt ? (
                  "Open it from your home screen like any other app."
                ) : platform === "ios" ? (
                  <>
                    In Safari, tap <strong>Share</strong>, then{" "}
                    <strong>Add to Home Screen</strong>.
                  </>
                ) : (
                  <>
                    In Chrome, tap the <strong>three dots</strong>, then{" "}
                    <strong>Install app</strong>.
                  </>
                )}
              </p>
            </div>
          </div>
          <div className="mt-3 flex gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={handleDismiss}
              className="flex-1"
            >
              {deferredPrompt ? "Not now" : "Got it"}
            </Button>
            {deferredPrompt && (
              <Button size="sm" onClick={handleInstallClick} className="flex-1">
                Install
              </Button>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
