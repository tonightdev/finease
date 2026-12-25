"use client";

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
} from "react";
import {
  Fingerprint,
  ScanFace,
  Lock,
  Delete,
  KeyRound,
  ShieldCheck,
  RefreshCw,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { SplashScreen } from "@/components/ui/SplashScreen";
import toast from "react-hot-toast";
import { useAuth } from "@/components/auth/AuthProvider";
import { useSelector } from "react-redux";
import { haptics } from "@/lib/haptics";
import { signOutDevice } from "@/lib/session";
import { RootState } from "@/store";

export type LockType = "fingerprint" | "facelock" | "pin" | "biometric";

interface SecurityContextType {
  isLocked: boolean;
  isLockEnabled: boolean;
  lockType: LockType;
  toggleLock: (
    enabled: boolean,
    type?: LockType,
    pin?: string,
  ) => Promise<boolean>;
  authenticate: () => Promise<boolean>;
}

const SecurityContext = createContext<SecurityContextType | undefined>(
  undefined,
);

/** Time in the background after which the app asks to be unlocked again. */
const RELOCK_AFTER_MS = 60 * 1000;

const DIAL_KEYS = [
  { num: "1", sub: "" },
  { num: "2", sub: "ABC" },
  { num: "3", sub: "DEF" },
  { num: "4", sub: "GHI" },
  { num: "5", sub: "JKL" },
  { num: "6", sub: "MNO" },
  { num: "7", sub: "PQRS" },
  { num: "8", sub: "TUV" },
  { num: "9", sub: "WXYZ" },
];

function getValidRpId(): string | undefined {
  if (typeof window === "undefined") return undefined;
  const hostname = window.location.hostname;
  // If IP address or empty, omit rpId so browser automatically resolves origin domain
  if (
    !hostname ||
    /^(\d{1,3}\.){3}\d{1,3}$/.test(hostname) ||
    hostname.includes(":")
  ) {
    return undefined;
  }
  return hostname;
}

async function hashPin(pin: string): Promise<string> {
  if (typeof window === "undefined" || !window.crypto?.subtle) return pin;
  const enc = new TextEncoder();
  const digest = await window.crypto.subtle.digest(
    "SHA-256",
    enc.encode(`finease_pin_salt_${pin}`),
  );
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function SecurityProvider({ children }: { children: React.ReactNode }) {
  const [isLockEnabled, setIsLockEnabled] = useState(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("finease_app_lock") === "true";
    }
    return false;
  });

  const [lockType, setLockType] = useState<LockType>(() => {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("finease_lock_type") as LockType;
      return stored || "biometric";
    }
    return "biometric";
  });

  const [isLocked, setIsLocked] = useState(() => {
    if (typeof window !== "undefined") {
      const enabled =
        localStorage.getItem("finease_app_lock") === "true" ||
        !!localStorage.getItem("finease_pin");
      const sessionAuthenticated =
        sessionStorage.getItem("finease_session_authenticated") === "true";
      return enabled && !sessionAuthenticated;
    }
    return false;
  });

  const [isChecking, setIsChecking] = useState(true);
  const [enteredPin, setEnteredPin] = useState("");
  const [authenticating, setAuthenticating] = useState(false);
  const [isShake, setIsShake] = useState(false);
  const [isError, setIsError] = useState(false);
  const [usePinFallback, setUsePinFallback] = useState(false);
  const [lockoutRemaining, setLockoutRemaining] = useState<number>(() => {
    if (typeof window !== "undefined") {
      const until = Number(localStorage.getItem("finease_lockout_until")) || 0;
      const rem = Math.ceil((until - Date.now()) / 1000);
      return rem > 0 ? rem : 0;
    }
    return 0;
  });
  const isAuthenticatingRef = useRef(false);

  useEffect(() => {
    if (lockoutRemaining <= 0) return;
    const interval = setInterval(() => {
      setLockoutRemaining((prev) => {
        if (prev <= 1) {
          localStorage.removeItem("finease_lockout_until");
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [lockoutRemaining]);

  const hasStoredPin =
    typeof window !== "undefined" && !!localStorage.getItem("finease_pin");
  const hasStoredBiometric =
    typeof window !== "undefined" &&
    !!localStorage.getItem("finease_credential_id");

  const authenticate = useCallback(async (): Promise<boolean> => {
    if (isAuthenticatingRef.current) return false;

    try {
      isAuthenticatingRef.current = true;
      setAuthenticating(true);

      // Without a sensor the app stays locked. The PIN, or signing out and
      // back in with a password, are the ways past this screen.
      const available =
        typeof window !== "undefined" &&
        !!window.PublicKeyCredential &&
        (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable());
      if (!available) {
        if (hasStoredPin) {
          setUsePinFallback(true);
        } else {
          toast.error(
            "Biometrics are not available here. Sign out and log in again.",
            { id: "security-status" },
          );
        }
        isAuthenticatingRef.current = false;
        setAuthenticating(false);
        return false;
      }

      const credentialId = localStorage.getItem("finease_credential_id");
      if (!credentialId) {
        if (hasStoredPin) {
          setUsePinFallback(true);
        }
        isAuthenticatingRef.current = false;
        setAuthenticating(false);
        return false;
      }

      const challenge = new Uint8Array(32);
      window.crypto.getRandomValues(challenge);

      const uint8Id = Uint8Array.from(atob(credentialId), (c) =>
        c.charCodeAt(0),
      );

      const rpId = getValidRpId();

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const publicKeyOptions: any = {
        challenge,
        allowCredentials: [
          {
            id: uint8Id,
            type: "public-key",
            transports: ["internal"],
          },
        ],
        userVerification: "required",
        hints: ["client-device"],
        timeout: 60000,
      };

      if (rpId) {
        publicKeyOptions.rpId = rpId;
      }

      const options = { publicKey: publicKeyOptions };

      const assertion = await navigator.credentials.get(options);
      if (assertion) {
        setIsLocked(false);
        sessionStorage.setItem("finease_session_authenticated", "true");
        isAuthenticatingRef.current = false;
        setAuthenticating(false);
        return true;
      }

      isAuthenticatingRef.current = false;
      setAuthenticating(false);
      return false;
    } catch {
      isAuthenticatingRef.current = false;
      setAuthenticating(false);
      return false;
    }
  }, [hasStoredPin]);

  const { user, loading: authLoading } = useAuth();
  const accountsLoading = useSelector(
    (state: RootState) => state.accounts.loading,
  );
  const accountsCount = useSelector(
    (state: RootState) => state.accounts.items.length,
  );

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;

    if (
      isLocked &&
      (lockType === "fingerprint" ||
        lockType === "facelock" ||
        lockType === "biometric")
    ) {
      timer = setTimeout(() => {
        void authenticate();
      }, 500);
    } else {
      const isAuthReady = !authLoading;
      const isDataReady = user ? accountsCount > 0 || !accountsLoading : true;

      if (isAuthReady && isDataReady) {
        timer = setTimeout(() => {
          setIsChecking(false);
        }, 80);
      }
    }

    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [
    authenticate,
    isLocked,
    lockType,
    authLoading,
    user,
    accountsLoading,
    accountsCount,
  ]);

  // Lock again when the app comes back after a while in the background.
  useEffect(() => {
    if (!isLockEnabled) return undefined;
    let hiddenAt = 0;
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        hiddenAt = Date.now();
        return;
      }
      if (hiddenAt && Date.now() - hiddenAt >= RELOCK_AFTER_MS) {
        sessionStorage.removeItem("finease_session_authenticated");
        setEnteredPin("");
        setUsePinFallback(false);
        setIsLocked(true);
      }
      hiddenAt = 0;
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [isLockEnabled]);

  const registerCredential = async (): Promise<boolean> => {
    try {
      if (typeof window === "undefined" || !window.PublicKeyCredential) {
        toast.dismiss();
        toast.error(
          "This browser does not support fingerprint or face unlock",
          {
            id: "security-status",
          },
        );
        return false;
      }

      const available =
        await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
      if (!available) {
        toast.dismiss();
        toast.error("No fingerprint or face unlock found", {
          id: "security-status",
        });
        return false;
      }

      const challenge = new Uint8Array(32);
      window.crypto.getRandomValues(challenge);

      const userId = new Uint8Array(16);
      window.crypto.getRandomValues(userId);

      const rpId = getValidRpId();

      // WebAuthn configuration specifically enforcing local platform biometric
      // residentKey: "discouraged" prevents prompting for cloud passkeys in Google Password Manager
      // hints: ["client-device"] directs Android/iOS to invoke local fingerprint/face sensor directly
      // transports: ["internal"] ensures only on-device hardware sensor is targeted
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const publicKeyOptions: any = {
        challenge,
        rp: {
          name: "FinEase",
        },
        user: {
          id: userId,
          name: "finease-device-sensor",
          displayName: "FinEase",
        },
        pubKeyCredParams: [
          { type: "public-key", alg: -7 }, // ES256
          { type: "public-key", alg: -257 }, // RS256
        ],
        timeout: 60000,
        hints: ["client-device"],
        authenticatorSelection: {
          authenticatorAttachment: "platform",
          userVerification: "required",
          residentKey: "discouraged",
          requireResidentKey: false,
        },
        attestation: "none",
        excludeCredentials: [],
      };

      if (rpId) {
        publicKeyOptions.rp.id = rpId;
      }

      const options = { publicKey: publicKeyOptions };

      const credential = (await navigator.credentials.create(
        options,
      )) as PublicKeyCredential;

      if (credential) {
        const idBase64 = btoa(
          String.fromCharCode(...new Uint8Array(credential.rawId)),
        );
        localStorage.setItem("finease_credential_id", idBase64);
        setIsLocked(false);
        sessionStorage.setItem("finease_session_authenticated", "true");
        return true;
      }
      return false;
    } catch (err: unknown) {
      const error = err as Error;
      toast.dismiss();
      if (error?.name === "NotAllowedError") {
        toast.error("Cancelled", {
          id: "security-status",
        });
      } else {
        toast.error("Could not turn it on. Please try again.", {
          id: "security-status",
        });
      }
      return false;
    }
  };

  const toggleLock = async (
    enabled: boolean,
    type: LockType = "fingerprint",
    pin?: string,
  ): Promise<boolean> => {
    if (enabled) {
      if (
        type === "fingerprint" ||
        type === "facelock" ||
        type === "biometric"
      ) {
        const isAppleFaceDevice =
          typeof window !== "undefined" &&
          /iphone|ipad|ipod/.test(window.navigator.userAgent.toLowerCase());
        const targetType =
          type === "facelock"
            ? "facelock"
            : type === "fingerprint"
              ? "fingerprint"
              : "biometric";
        const success = await registerCredential();
        if (success) {
          setIsLockEnabled(true);
          setLockType(targetType);
          localStorage.setItem("finease_app_lock", "true");
          localStorage.setItem("finease_lock_type", targetType);
          toast.dismiss();
          toast.success(
            targetType === "facelock" ||
              (targetType === "biometric" && isAppleFaceDevice)
              ? "Face unlock is on"
              : "Fingerprint unlock is on",
            { id: "security-status" },
          );
          return true;
        }
        return false;
      } else if (type === "pin" && pin) {
        setIsLockEnabled(true);
        setLockType("pin");
        localStorage.setItem("finease_app_lock", "true");
        localStorage.setItem("finease_lock_type", "pin");
        const hashed = await hashPin(pin);
        localStorage.setItem("finease_pin", hashed);
        sessionStorage.setItem("finease_session_authenticated", "true");
        toast.dismiss();
        toast.success("PIN lock is on", { id: "security-status" });
        return true;
      }
      return false;
    } else {
      setIsLockEnabled(false);
      localStorage.removeItem("finease_app_lock");
      localStorage.removeItem("finease_credential_id");
      localStorage.removeItem("finease_lock_type");
      localStorage.removeItem("finease_pin");
      sessionStorage.removeItem("finease_session_authenticated");
      toast.dismiss();
      toast.success("App lock is off", { id: "security-status" });
      return true;
    }
  };

  const handlePinInput = useCallback(
    (num: string) => {
      if (lockoutRemaining > 0) {
        toast.dismiss("vault-pin-toast");
        toast.error(`Too many tries. Wait ${lockoutRemaining}s.`, {
          id: "vault-pin-toast",
        });
        return;
      }

      haptics.tick();

      setEnteredPin((prev) => {
        if (prev.length >= 4) return prev;
        const next = prev + num;

        // As user begins re-typing, immediately dismiss any prior error toast
        if (prev.length === 0) {
          toast.dismiss("vault-pin-toast");
        }

        if (next.length === 4) {
          const storedPin = localStorage.getItem("finease_pin");
          void (async () => {
            const hashedInput = await hashPin(next);
            if (next === storedPin || hashedInput === storedPin) {
              if (next === storedPin) {
                localStorage.setItem("finease_pin", hashedInput);
              }
              localStorage.removeItem("finease_pin_failures");
              localStorage.removeItem("finease_lockout_until");
              setLockoutRemaining(0);
              toast.dismiss();
              setIsLocked(false);
              sessionStorage.setItem("finease_session_authenticated", "true");
              haptics.success();
              toast.success("Unlocked", { id: "vault-pin-toast" });
              setEnteredPin("");
            } else {
              const currentFails =
                (Number(localStorage.getItem("finease_pin_failures")) || 0) + 1;
              localStorage.setItem(
                "finease_pin_failures",
                String(currentFails),
              );

              setIsShake(true);
              setIsError(true);
              haptics.warning();
              toast.dismiss();

              if (currentFails >= 5) {
                const lockoutUntil = Date.now() + 30000;
                localStorage.setItem(
                  "finease_lockout_until",
                  String(lockoutUntil),
                );
                setLockoutRemaining(30);
                toast.error("Too many tries. Wait 30 seconds.", {
                  id: "vault-pin-toast",
                });
              } else {
                toast.error(
                  `Wrong PIN. ${5 - currentFails} attempt${5 - currentFails === 1 ? "" : "s"} left.`,
                  { id: "vault-pin-toast" },
                );
              }

              setTimeout(() => setIsShake(false), 450);
              setTimeout(() => {
                setIsError(false);
                setEnteredPin("");
              }, 600);
            }
          })();
          return next;
        }
        return next;
      });
    },
    [lockoutRemaining],
  );

  const handleDeleteDigit = useCallback(() => {
    haptics.tick();
    toast.dismiss("vault-pin-toast");
    setEnteredPin((prev) => prev.slice(0, -1));
  }, []);

  // Physical Keyboard Listener for Web/Desktop
  useEffect(() => {
    if (!isLocked) return;
    const isShowingPin = lockType === "pin" || usePinFallback;
    if (!isShowingPin) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't capture when modifier keys are active
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key >= "0" && e.key <= "9") {
        e.preventDefault();
        handlePinInput(e.key);
      } else if (e.key === "Backspace") {
        e.preventDefault();
        handleDeleteDigit();
      } else if (e.key === "Escape" && usePinFallback) {
        e.preventDefault();
        setUsePinFallback(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isLocked, lockType, usePinFallback, handlePinInput, handleDeleteDigit]);

  const isAppleFaceDevice =
    typeof window !== "undefined" &&
    /iphone|ipad|ipod/.test(window.navigator.userAgent.toLowerCase());

  const effectiveLockMode =
    lockType === "biometric"
      ? isAppleFaceDevice
        ? "facelock"
        : "fingerprint"
      : lockType;

  const activeLockMode = usePinFallback ? "pin" : effectiveLockMode;

  return (
    <SecurityContext.Provider
      value={{ isLocked, isLockEnabled, lockType, toggleLock, authenticate }}
    >
      {!isChecking && !isLocked && children}
      <AnimatePresence>
        {isChecking ? (
          <motion.div
            key="loading"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[9999]"
          >
            <SplashScreen />
          </motion.div>
        ) : isLocked ? (
          <motion.div
            key="locked"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[200] bg-slate-50 dark:bg-[#020408] flex flex-col items-center justify-center p-4 sm:p-6 select-none overflow-y-auto"
          >
            <div className="w-full max-w-sm flex flex-col items-center my-auto">
              {/* Vault Header Icon */}
              <div className="relative mb-6">
                <div className="size-16 sm:size-20 rounded-3xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shadow-xl shadow-primary/10">
                  {activeLockMode === "facelock" ? (
                    <ScanFace className="w-8 h-8 sm:w-10 sm:h-10 text-primary" />
                  ) : activeLockMode === "fingerprint" ? (
                    <Fingerprint className="w-8 h-8 sm:w-10 sm:h-10 text-primary" />
                  ) : (
                    <Lock className="w-8 h-8 sm:w-10 sm:h-10 text-primary" />
                  )}
                </div>
                <div className="absolute -bottom-1 -right-1 size-6 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-md">
                  <ShieldCheck className="w-3.5 h-3.5" />
                </div>
              </div>

              {/* Title & Subtitle */}
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white mb-2 text-center">
                FinEase is locked
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400 mb-8 text-center">
                {activeLockMode === "facelock"
                  ? "Use your face to open it"
                  : activeLockMode === "fingerprint"
                    ? "Use your fingerprint to open it"
                    : "Enter your PIN"}
              </p>

              {/* View 1: PIN Unlock Pad (Web + Mobile) */}
              {activeLockMode === "pin" ? (
                <div className="w-full flex flex-col items-center space-y-6 sm:space-y-8">
                  {/* Lockout Warning Banner if Active */}
                  {lockoutRemaining > 0 && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="px-4 py-2 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs font-bold text-center"
                    >
                      Too many tries. Wait {lockoutRemaining} seconds
                    </motion.div>
                  )}

                  {/* 4 Animated Indicator Dots */}
                  <motion.div
                    animate={isShake ? { x: [-12, 12, -8, 8, -4, 4, 0] } : {}}
                    transition={{ duration: 0.4 }}
                    className="flex justify-center gap-5 sm:gap-6"
                  >
                    {[0, 1, 2, 3].map((idx) => (
                      <motion.div
                        key={idx}
                        animate={{ scale: enteredPin.length > idx ? 1.15 : 1 }}
                        className={`size-4 sm:size-4.5 rounded-full border-2 transition-all duration-200 ${
                          isError
                            ? "border-rose-500 bg-rose-500 shadow-lg shadow-rose-500/40"
                            : enteredPin.length > idx
                              ? "bg-primary border-primary shadow-lg shadow-primary/30"
                              : "border-slate-300 dark:border-white/20 bg-transparent"
                        }`}
                      />
                    ))}
                  </motion.div>

                  {/* 3x4 Responsive Keypad Grid */}
                  <div
                    className={`grid grid-cols-3 gap-y-3.5 sm:gap-y-4 gap-x-5 sm:gap-x-7 w-full max-w-[280px] sm:max-w-[320px] mx-auto transition-opacity ${
                      lockoutRemaining > 0
                        ? "opacity-40 pointer-events-none"
                        : "opacity-100"
                    }`}
                  >
                    {DIAL_KEYS.map(({ num, sub }) => (
                      <button
                        key={num}
                        type="button"
                        disabled={lockoutRemaining > 0}
                        onClick={() => handlePinInput(num)}
                        className="size-16 sm:size-18 rounded-full mx-auto flex flex-col items-center justify-center bg-white dark:bg-white/5 border border-slate-200/80 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/10 active:bg-primary/20 active:text-primary active:scale-95 transition-all shadow-sm hover:shadow select-none cursor-pointer disabled:cursor-not-allowed"
                      >
                        <span className="text-2xl sm:text-[26px] font-bold text-slate-800 dark:text-white leading-none">
                          {num}
                        </span>
                        {sub && (
                          <span className="text-xs font-bold text-slate-400 dark:text-slate-500 mt-0.5">
                            {sub}
                          </span>
                        )}
                      </button>
                    ))}

                    {/* Bottom Row: Quick Biometric Switch / Empty Slot */}
                    <div className="size-16 sm:size-18 mx-auto flex items-center justify-center">
                      {usePinFallback || hasStoredBiometric ? (
                        <button
                          type="button"
                          onClick={() => {
                            setUsePinFallback(false);
                            setEnteredPin("");
                            void authenticate();
                          }}
                          className="size-14 sm:size-16 rounded-full flex items-center justify-center text-slate-500 hover:text-primary hover:bg-primary/10 active:scale-95 transition-all cursor-pointer"
                          title="Use fingerprint or face"
                        >
                          {lockType === "facelock" ? (
                            <ScanFace className="w-6 h-6 text-primary" />
                          ) : (
                            <Fingerprint className="w-6 h-6 text-primary" />
                          )}
                        </button>
                      ) : null}
                    </div>

                    {/* Digit 0 */}
                    <button
                      type="button"
                      disabled={lockoutRemaining > 0}
                      onClick={() => handlePinInput("0")}
                      className="size-16 sm:size-18 rounded-full mx-auto flex flex-col items-center justify-center bg-white dark:bg-white/5 border border-slate-200/80 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/10 active:bg-primary/20 active:text-primary active:scale-95 transition-all shadow-sm hover:shadow select-none cursor-pointer disabled:cursor-not-allowed"
                    >
                      <span className="text-2xl sm:text-[26px] font-bold text-slate-800 dark:text-white leading-none">
                        0
                      </span>
                    </button>

                    {/* Backspace / Delete Key */}
                    <button
                      type="button"
                      disabled={lockoutRemaining > 0}
                      onClick={handleDeleteDigit}
                      className="size-16 sm:size-18 rounded-full mx-auto flex items-center justify-center text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 active:scale-90 transition-all select-none cursor-pointer disabled:cursor-not-allowed"
                      aria-label="Delete digit"
                    >
                      <Delete className="w-6 h-6 sm:w-7 sm:h-7" />
                    </button>
                  </div>
                </div>
              ) : activeLockMode === "facelock" ? (
                /* View 2: Face Lock Screen */
                <div className="w-full flex flex-col items-center space-y-6">
                  <div className="relative size-36 sm:size-44 rounded-3xl bg-primary/5 border-2 border-dashed border-primary/30 flex items-center justify-center overflow-hidden">
                    {/* Scanner line animation */}
                    <motion.div
                      animate={{ y: [-50, 50, -50] }}
                      transition={{
                        duration: 2.4,
                        repeat: Infinity,
                        ease: "easeInOut",
                      }}
                      className="absolute inset-x-2 h-1 bg-gradient-to-r from-transparent via-primary to-transparent shadow-[0_0_12px_#135bec]"
                    />
                    <ScanFace className="w-20 h-20 text-primary opacity-80" />
                  </div>

                  <div className="text-center space-y-1">
                    <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                      Look at your phone
                    </p>
                    <p className="text-[13px] text-slate-500 dark:text-slate-400">
                      It opens when your face is recognised
                    </p>
                  </div>

                  <div className="w-full space-y-3 pt-2">
                    <button
                      disabled={authenticating}
                      onClick={async () => {
                        const success = await authenticate();
                        if (!success) {
                          toast.dismiss();
                          toast.error("Face not recognised", {
                            id: "security-status",
                          });
                        }
                      }}
                      className="w-full h-12 rounded-2xl bg-primary text-white font-semibold text-sm flex items-center justify-center gap-2.5 shadow-lg shadow-primary/25 hover:bg-primary/90 active:scale-95 transition-all disabled:opacity-50 cursor-pointer"
                    >
                      {authenticating ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          <span>Checking...</span>
                        </>
                      ) : (
                        <>
                          <ScanFace className="w-4 h-4" />
                          <span>Try again</span>
                        </>
                      )}
                    </button>

                    {hasStoredPin && (
                      <button
                        onClick={() => {
                          setUsePinFallback(true);
                          setEnteredPin("");
                        }}
                        className="w-full h-11 rounded-2xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 font-semibold text-sm hover:bg-slate-200 dark:hover:bg-white/10 active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <KeyRound className="w-4 h-4 text-slate-400" />
                        <span>Use PIN</span>
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                /* View 3: Fingerprint Lock Screen */
                <div className="w-full flex flex-col items-center space-y-6">
                  <div className="relative size-36 sm:size-44 rounded-full flex items-center justify-center">
                    {/* Animated Pulsing Rings */}
                    <motion.div
                      animate={{
                        scale: [1, 1.25, 1],
                        opacity: [0.6, 0.15, 0.6],
                      }}
                      transition={{
                        duration: 2.2,
                        repeat: Infinity,
                        ease: "easeInOut",
                      }}
                      className="absolute inset-0 rounded-full border-2 border-primary"
                    />
                    <motion.div
                      animate={{
                        scale: [1, 1.45, 1],
                        opacity: [0.4, 0.05, 0.4],
                      }}
                      transition={{
                        duration: 2.2,
                        repeat: Infinity,
                        delay: 0.3,
                        ease: "easeInOut",
                      }}
                      className="absolute inset-0 rounded-full border border-primary/50"
                    />
                    <div className="size-24 rounded-full bg-primary/10 border border-primary/30 flex items-center justify-center shadow-lg shadow-primary/20">
                      <Fingerprint className="w-14 h-14 text-primary" />
                    </div>
                  </div>

                  <div className="text-center space-y-1">
                    <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                      Touch the fingerprint sensor
                    </p>
                    <p className="text-[13px] text-slate-500 dark:text-slate-400">
                      It opens when your finger is recognised
                    </p>
                  </div>

                  <div className="w-full space-y-3 pt-2">
                    <button
                      disabled={authenticating}
                      onClick={async () => {
                        const success = await authenticate();
                        if (!success) {
                          toast.dismiss();
                          toast.error("Fingerprint not recognised", {
                            id: "security-status",
                          });
                        }
                      }}
                      className="w-full h-12 rounded-2xl bg-primary text-white font-semibold text-sm flex items-center justify-center gap-2.5 shadow-lg shadow-primary/25 hover:bg-primary/90 active:scale-95 transition-all disabled:opacity-50 cursor-pointer"
                    >
                      {authenticating ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          <span>Checking...</span>
                        </>
                      ) : (
                        <>
                          <Fingerprint className="w-4 h-4" />
                          <span>Unlock</span>
                        </>
                      )}
                    </button>

                    {hasStoredPin && (
                      <button
                        onClick={() => {
                          setUsePinFallback(true);
                          setEnteredPin("");
                        }}
                        className="w-full h-11 rounded-2xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 font-semibold text-sm hover:bg-slate-200 dark:hover:bg-white/10 active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <KeyRound className="w-4 h-4 text-slate-400" />
                        <span>Use PIN</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Bottom Security Footer */}
              <div className="mt-8 sm:mt-10 flex flex-col items-center gap-4">
                <button
                  onClick={() => {
                    signOutDevice();
                    window.location.href = "/login";
                  }}
                  className="min-h-11 px-4 text-[13px] font-semibold text-rose-500 hover:text-rose-600 transition-colors cursor-pointer"
                >
                  Sign out of this device
                </button>
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </SecurityContext.Provider>
  );
}

export const useSecurity = () => {
  const context = useContext(SecurityContext);
  if (!context)
    throw new Error("useSecurity must be used within SecurityProvider");
  return context;
};
