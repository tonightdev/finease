import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number, forceGhost?: boolean) {
  if (
    forceGhost ||
    (typeof document !== "undefined" &&
      document.documentElement.classList.contains("ghost-mode"))
  ) {
    return "*****";
  }
  return rupees(amount);
}

const rupeeFormat = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});

/** ₹12,34,567, whether or not ghost mode is on. */
export const rupees = (amount: number): string => rupeeFormat.format(amount);

/** ₹12.35L, whether or not ghost mode is on. */
export function compactRupees(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? "-" : "";
  if (abs >= 1_00_00_000) {
    return `${sign}₹${(abs / 1_00_00_000).toFixed(abs >= 10_00_00_000 ? 1 : 2)}Cr`;
  }
  if (abs >= 1_00_000) {
    return `${sign}₹${(abs / 1_00_000).toFixed(abs >= 10_00_000 ? 1 : 2)}L`;
  }
  if (abs >= 1_000) {
    return `${sign}₹${(abs / 1_000).toFixed(1)}K`;
  }
  return `${sign}₹${abs.toFixed(0)}`;
}

export function formatDate(dateString: string | Date | number) {
  if (!dateString) return "";
  const date = new Date(dateString);
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function parseUserAgent(ua: string) {
  if (!ua)
    return { isMobile: false, isPWA: false, browser: "Unknown", os: "Unknown" };

  const isMobile = /mobile|android|iphone|ipad|phone/i.test(ua);
  const isPWA = /standalone|pwa|finEase-app/i.test(ua);

  let browser = "Unknown Browser";
  if (/edg/i.test(ua)) browser = "Edge";
  else if (/chrome|crios/i.test(ua)) browser = "Chrome";
  else if (/firefox|fxios/i.test(ua)) browser = "Firefox";
  else if (/safari/i.test(ua) && !/chrome|crios/i.test(ua)) browser = "Safari";
  else if (/opera|opr/i.test(ua)) browser = "Opera";
  else if (/trident/i.test(ua)) browser = "Internet Explorer";

  let os = "Unknown OS";
  if (/windows/i.test(ua)) os = "Windows";
  // iPhones say "like Mac OS X", so they come first.
  else if (/iphone|ipad|ipod/i.test(ua)) os = "iOS";
  else if (/macintosh|mac os/i.test(ua)) os = "macOS";
  else if (/android/i.test(ua)) os = "Android";
  else if (/linux/i.test(ua)) os = "Linux";

  return { isMobile, isPWA, browser, os };
}
