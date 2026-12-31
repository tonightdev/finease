"use client";

import {
  useEffect,
  createContext,
  useContext,
  useState,
  useCallback,
  useRef,
} from "react";
import toast from "react-hot-toast";
import api from "@/lib/api";
import { useAuth } from "@/components/auth/AuthProvider";

interface NotificationContextType {
  isSupported: boolean;
  permission: NotificationPermission;
  isSubscribed: boolean;
  requestPermission: () => Promise<void>;
  /** Resolves to true once the server knows this device. */
  subscribeUser: () => Promise<boolean>;
  sendTestNotification: () => Promise<void>;
}

const NotificationContext = createContext<NotificationContextType | undefined>(
  undefined,
);

// Helper to convert VAPID key
function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function NotificationProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user } = useAuth();
  const [isSupported, setIsSupported] = useState(false);
  const [permission, setPermission] =
    useState<NotificationPermission>("default");
  const [isSubscribed, setIsSubscribed] = useState(false);
  const isTestingRef = useRef(false);

  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      "Notification" in window &&
      "serviceWorker" in navigator
    ) {
      setIsSupported(true);
      setPermission(Notification.permission);
    }
  }, []);

  const getVapidPublicKey = useCallback(async (): Promise<string> => {
    const envKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    if (envKey) return envKey;

    try {
      const res = await api.get<{ publicKey: string | null }>(
        "/auth/notifications/vapid-public-key",
      );
      if (res.data?.publicKey) {
        return res.data.publicKey;
      }
    } catch (e) {
      console.warn("Could not fetch VAPID key from API:", e);
    }

    return "";
  }, []);

  const subscribing = useRef<Promise<boolean> | null>(null);

  const subscribe = useCallback(async (): Promise<boolean> => {
    if (
      typeof window === "undefined" ||
      !("serviceWorker" in navigator) ||
      !("Notification" in window) ||
      Notification.permission !== "granted"
    ) {
      return false;
    }

    try {
      // Get service worker registration with timeout
      let registration: ServiceWorkerRegistration;
      try {
        registration = await Promise.race([
          navigator.serviceWorker.ready,
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error("SW ready timeout")), 3000),
          ),
        ]);
      } catch {
        registration = await navigator.serviceWorker.register("/sw.js", {
          scope: "/",
        });
        // Ensure the service worker is active before subscribing
        if (!registration.active) {
          const worker = registration.installing || registration.waiting;
          if (worker) {
            await new Promise<void>((resolve) => {
              worker.addEventListener("statechange", () => {
                if (worker.state === "activated") resolve();
              });
              setTimeout(resolve, 2000);
            });
          }
        }
      }

      let subscription = await registration.pushManager.getSubscription();
      const key = await getVapidPublicKey();

      // Made with an older key of the server, which can no longer reach it.
      const madeWith = subscription?.options.applicationServerKey;
      if (subscription && key && madeWith) {
        const wanted = urlBase64ToUint8Array(key);
        const actual = new Uint8Array(madeWith);
        if (
          actual.length !== wanted.length ||
          actual.some((byte, i) => byte !== wanted[i])
        ) {
          await subscription.unsubscribe();
          subscription = null;
        }
      }

      if (!subscription) {
        if (!key) {
          console.warn(
            "No VAPID public key available. Push subscription skipped.",
          );
          return false;
        }
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(key),
        });
      }

      setIsSubscribed(true);
      if (!localStorage.getItem("finease_token")) return false;
      await api.post("/auth/notifications/subscribe", subscription.toJSON());
      return true;
    } catch (error) {
      console.error("Failed to subscribe to push notifications:", error);
      return false;
    }
  }, [getVapidPublicKey]);

  /** Callers that arrive together share one attempt. */
  const subscribeUser = useCallback((): Promise<boolean> => {
    subscribing.current ??= subscribe().finally(() => {
      subscribing.current = null;
    });
    return subscribing.current;
  }, [subscribe]);

  // Auto-subscribe/synchronize if permission is already allowed and user is logged in
  useEffect(() => {
    if (permission === "granted" && user) {
      void subscribeUser();
    }
  }, [permission, user, subscribeUser]);

  const requestPermission = useCallback(async () => {
    if (typeof window === "undefined") return;

    // Detection for iOS
    const isIOS =
      /iPad|iPhone|iPod/.test(navigator.userAgent) && !("MSStream" in window);
    const isStandalone =
      "standalone" in window.navigator &&
      (window.navigator as Navigator & { standalone: boolean }).standalone;

    const supported = "Notification" in window && "serviceWorker" in navigator;

    if (!supported) {
      if (isIOS && !isStandalone) {
        toast(
          "To enable notifications on iOS:\n1. Tap the Share button (⬆)\n2. Tap 'Add to Home Screen'\n3. Open FinEase from your Home Screen",
          {
            duration: 5000,
            icon: "📱",
          },
        );
      } else {
        toast.error("This browser has no notifications.");
      }
      return;
    }

    try {
      const result = await Notification.requestPermission();
      setPermission(result);
      if (result === "granted") {
        if (await subscribeUser()) {
          toast.success("Reminders are on for this device");
        } else {
          toast.error("Could not turn them on. Please try again.");
        }
      } else if (result === "denied") {
        if (isIOS) {
          toast.error(
            "Notifications blocked. Go to Settings > Notifications > FinEase to enable.",
            { duration: 4000 },
          );
        } else {
          toast.error(
            "Notifications blocked. Enable notifications in browser settings.",
          );
        }
      }
    } catch (error: unknown) {
      console.error(
        "Error requesting notification permission:",
        error instanceof Error ? error.message : String(error),
      );
    }
  }, [subscribeUser]);

  const sendTestNotification = useCallback(async () => {
    if (typeof window === "undefined") return;

    if (typeof Notification === "undefined") {
      toast.error("Notifications are not supported on this browser.");
      return;
    }

    if (Notification.permission !== "granted") {
      toast.error("Please enable notifications first.");
      return;
    }

    // A second tap while the first test is on its way would send another one.
    if (isTestingRef.current) return;
    isTestingRef.current = true;

    try {
      if (!(await subscribeUser())) {
        toast.error("This device could not be registered. Please try again.");
        return;
      }
      // Sent by the server, the same way as the daily reminder. Showing one
      // from here instead would hide that reminders do not arrive.
      const { data } = await api.post<{ success: boolean; reason?: string }>(
        "/auth/notifications/test",
      );
      if (data.success) {
        toast.success("Sent. It arrives in a few seconds.");
      } else {
        toast.error("The server could not reach this device");
      }
    } catch (error) {
      console.error("Test notification failed:", error);
      toast.error("Could not send it. Check your connection.");
    } finally {
      isTestingRef.current = false;
    }
  }, [subscribeUser]);

  return (
    <NotificationContext.Provider
      value={{
        isSupported,
        permission,
        isSubscribed,
        requestPermission,
        subscribeUser,
        sendTestNotification,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export const useNotifications = () => {
  const context = useContext(NotificationContext);
  if (context === undefined) {
    throw new Error(
      "useNotifications must be used within a NotificationProvider",
    );
  }
  return context;
};
