import React, { useState, useEffect, useCallback } from "react";
import {
  Shield,
  Fingerprint,
  ScanFace,
  ArrowLeft,
  Delete,
  Bell,
} from "lucide-react";
import { motion } from "framer-motion";
import { Modal } from "@/components/ui/Modal";
import toast from "react-hot-toast";
import { useSecurity } from "@/components/providers/SecurityProvider";
import { useNotifications } from "@/components/providers/NotificationProvider";
import { Button } from "@/components/ui/Button";
import { SessionList } from "@/components/dashboard/SessionList";
import { SettingsCard } from "./SettingsCard";
import { SettingsOptionCard } from "./SettingsOptionCard";
import { haptics } from "@/lib/haptics";

export function SecurityTab() {
  const { isLockEnabled, lockType, toggleLock } = useSecurity();
  const { permission, requestPermission, sendTestNotification } =
    useNotifications();

  // PIN Setup Modal state
  const [showPinSetup, setShowPinSetup] = useState(false);
  const [setupPin, setSetupPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [setupStep, setSetupStep] = useState<1 | 2>(1);
  const [setupError, setSetupError] = useState(false);

  // Dynamic device-based biometric detection
  const [deviceBiometric, setDeviceBiometric] = useState<{
    label: string;
    sublabel: string;
    isFace: boolean;
  }>({
    label: "Fingerprint or face",
    sublabel: "Uses this device",
    isFace: false,
  });

  useEffect(() => {
    if (typeof window !== "undefined") {
      const ua = window.navigator.userAgent.toLowerCase();
      const isIOS = /iphone|ipad|ipod/.test(ua);
      const isMac = /macintosh|mac os x/.test(ua) && !isIOS;
      const isAndroid = /android/.test(ua);
      const isWindows = /windows/.test(ua);

      if (isIOS) {
        setDeviceBiometric({
          label: "Face / Touch ID",
          sublabel: "Uses this device",
          isFace: true,
        });
      } else if (isMac) {
        setDeviceBiometric({
          label: "Touch ID",
          sublabel: "Fingerprint",
          isFace: false,
        });
      } else if (isWindows) {
        setDeviceBiometric({
          label: "Windows Hello",
          sublabel: "Uses this device",
          isFace: false,
        });
      } else if (isAndroid) {
        setDeviceBiometric({
          label: "Fingerprint",
          sublabel: "Or face unlock",
          isFace: false,
        });
      } else {
        setDeviceBiometric({
          label: "Fingerprint or face",
          sublabel: "Uses this device",
          isFace: false,
        });
      }
    }
  }, []);

  const handleClosePinSetup = useCallback(() => {
    setShowPinSetup(false);
    setSetupPin("");
    setConfirmPin("");
    setSetupStep(1);
    setSetupError(false);
    toast.dismiss("pin-setup-toast");
  }, []);

  const handleSetupPinInput = useCallback(
    async (num: string) => {
      haptics.tick();

      if (setupStep === 1) {
        if (setupPin.length < 4) {
          const next = setupPin + num;
          setSetupPin(next);
          if (next.length === 4) {
            setTimeout(() => setSetupStep(2), 250);
          }
        }
      } else {
        // Clear any existing error toast as soon as user types next attempt
        toast.dismiss("pin-setup-toast");
        if (confirmPin.length < 4) {
          const next = confirmPin + num;
          setConfirmPin(next);
          if (next.length === 4) {
            if (next === setupPin) {
              toast.dismiss();
              const success = await toggleLock(true, "pin", next);
              if (success) {
                haptics.success();
                handleClosePinSetup();
              }
            } else {
              setSetupError(true);
              haptics.warning();
              toast.dismiss();
              toast.error("PINs do not match. Try again.", {
                id: "pin-setup-toast",
              });
              setTimeout(() => {
                setConfirmPin("");
                setSetupError(false);
              }, 600);
            }
          }
        }
      }
    },
    [setupStep, setupPin, confirmPin, toggleLock, handleClosePinSetup],
  );

  const handleSetupPinDelete = useCallback(() => {
    haptics.tick();
    toast.dismiss("pin-setup-toast");
    if (setupStep === 1) {
      setSetupPin((p) => p.slice(0, -1));
    } else {
      if (confirmPin.length > 0) {
        setConfirmPin((p) => p.slice(0, -1));
      } else {
        setSetupStep(1);
      }
    }
  }, [setupStep, confirmPin.length]);

  // Physical Keyboard Listener during PIN Setup
  useEffect(() => {
    if (!showPinSetup) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key >= "0" && e.key <= "9") {
        e.preventDefault();
        void handleSetupPinInput(e.key);
      } else if (e.key === "Backspace") {
        e.preventDefault();
        handleSetupPinDelete();
      } else if (e.key === "Escape") {
        e.preventDefault();
        handleClosePinSetup();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    showPinSetup,
    handleSetupPinInput,
    handleSetupPinDelete,
    handleClosePinSetup,
  ]);

  const isBiometricActive =
    isLockEnabled &&
    (lockType === "biometric" ||
      lockType === "fingerprint" ||
      lockType === "facelock");

  const isPinActive = isLockEnabled && lockType === "pin";

  return (
    <div className="space-y-4 animate-in fade-in duration-200">
      {/* 1. App lock */}
      <SettingsCard
        icon={Shield}
        title="App lock"
        subtitle="Ask for your fingerprint, face or a PIN"
        headerAction={
          isLockEnabled ? (
            <Button
              onClick={() => toggleLock(false)}
              variant="outline"
              className="px-3 border-rose-500/20 text-rose-500 hover:bg-rose-500 hover:text-white"
            >
              Turn off
            </Button>
          ) : undefined
        }
      >
        {/* Exactly 2 Cards: Dynamic Biometric Card & PIN Card in 2-Column Mobile Grid */}
        <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
          <SettingsOptionCard
            icon={deviceBiometric.isFace ? ScanFace : Fingerprint}
            title={deviceBiometric.label}
            subtitle={deviceBiometric.sublabel}
            selected={isBiometricActive}
            onClick={() => {
              if (isBiometricActive) {
                void toggleLock(false);
              } else {
                void toggleLock(true, "biometric");
              }
            }}
          />

          <SettingsOptionCard
            icon={Shield}
            title="PIN"
            subtitle="4 digits"
            selected={isPinActive}
            onClick={() => {
              if (isPinActive) {
                void toggleLock(false);
              } else {
                setSetupStep(1);
                setSetupPin("");
                setConfirmPin("");
                setShowPinSetup(true);
              }
            }}
          />
        </div>
      </SettingsCard>

      {/* 2. Push Notifications Card */}
      <SettingsCard
        icon={Bell}
        title="Notifications"
        subtitle="Reminders for bills and renewals"
        headerAction={
          permission === "granted" ? (
            <Button
              onClick={sendTestNotification}
              variant="outline"
              size="sm"
              className="px-3 border-emerald-500/30 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 gap-1.5"
            >
              <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Send a test
            </Button>
          ) : (
            <Button
              onClick={requestPermission}
              disabled={permission === "denied"}
              variant="primary"
              size="sm"
              className="px-3 "
            >
              Enable
            </Button>
          )
        }
      >
        <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
          <span
            className={`size-2 rounded-full shrink-0 ${
              permission === "granted"
                ? "bg-emerald-500"
                : permission === "denied"
                  ? "bg-rose-500"
                  : "bg-amber-500"
            }`}
          />
          <span>
            {permission === "granted"
              ? "This device receives reminders."
              : permission === "denied"
                ? "Notifications are blocked. Allow them for FinEase in your device settings."
                : "Turn on to get reminders in time."}
          </span>
        </div>
      </SettingsCard>

      {/* 3. Active Authorization Sessions */}
      <SessionList />

      {/* 2-Step PIN Setup Modal */}
      <Modal
        isOpen={showPinSetup}
        onClose={handleClosePinSetup}
        title={setupStep === 1 ? "Choose a PIN" : "Type it again"}
        maxWidth="max-w-xs"
      >
        <div className="space-y-4 text-center select-none">
          <p className="text-[13px] text-slate-500 dark:text-slate-400">
            {setupStep === 1
              ? "4 digits, to open the app"
              : "The same 4 digits"}{" "}
            · Step {setupStep} of 2
          </p>

          {/* 4 Animated PIN Dots */}
          <motion.div
            animate={setupError ? { x: [-10, 10, -8, 8, -4, 4, 0] } : {}}
            transition={{ duration: 0.4 }}
            className="flex justify-center gap-4 sm:gap-5"
          >
            {[0, 1, 2, 3].map((i) => {
              const currentLength =
                setupStep === 1 ? setupPin.length : confirmPin.length;
              return (
                <div
                  key={i}
                  className={`size-4 rounded-full border-2 transition-all duration-200 ${
                    setupError
                      ? "border-rose-500 bg-rose-500 shadow-lg shadow-rose-500/40"
                      : currentLength > i
                        ? "bg-primary border-primary scale-110 shadow-lg shadow-primary/30"
                        : "border-slate-300 dark:border-white/20"
                  }`}
                />
              );
            })}
          </motion.div>

          {/* 3x4 Responsive Grid Keypad */}
          <div className="grid grid-cols-3 gap-2.5 sm:gap-3 max-w-[260px] mx-auto">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => void handleSetupPinInput(num)}
                className="h-13 rounded-2xl font-bold text-lg bg-slate-100 dark:bg-white/5 text-slate-800 dark:text-white hover:bg-slate-200 dark:hover:bg-white/10 active:bg-primary/20 active:text-primary active:scale-95 transition-all cursor-pointer select-none"
              >
                {num}
              </button>
            ))}

            {/* Bottom Row: Back to step 1 (if in step 2) or Clear, 0, Delete */}
            <div className="flex items-center justify-center">
              {setupStep === 2 ? (
                <button
                  type="button"
                  onClick={() => {
                    setSetupStep(1);
                    setConfirmPin("");
                  }}
                  className="size-12 rounded-2xl flex items-center justify-center text-slate-400 hover:text-primary hover:bg-primary/10 active:scale-95 transition-all cursor-pointer"
                  title="Back"
                >
                  <ArrowLeft size={18} />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setSetupPin("")}
                  className="min-h-8 px-3 text-xs font-semibold text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => void handleSetupPinInput("0")}
              className="h-13 rounded-2xl font-bold text-lg bg-slate-100 dark:bg-white/5 text-slate-800 dark:text-white hover:bg-slate-200 dark:hover:bg-white/10 active:bg-primary/20 active:text-primary active:scale-95 transition-all cursor-pointer select-none"
            >
              0
            </button>

            <button
              type="button"
              onClick={handleSetupPinDelete}
              className="h-13 rounded-2xl flex items-center justify-center text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 active:scale-90 transition-all cursor-pointer select-none"
              aria-label="Delete digit"
            >
              <Delete size={20} />
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
