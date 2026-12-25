import { signOutToken } from "@/lib/api";

const CACHE_PREFIX = "finease_redux_cache";

/** What a full sign-out removes. Display preferences are left alone. */
const DEVICE_KEYS = [
  "finease_token",
  "finease_token_map",
  "finease_multi_accounts",
  "finease_app_lock",
  "finease_lock_type",
  "finease_pin",
  "finease_pin_failures",
  "finease_lockout_until",
  "finease_credential_id",
];

export function readTokenMap(): Record<string, string> {
  try {
    const parsed: unknown = JSON.parse(
      localStorage.getItem("finease_token_map") || "{}",
    );
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, string>)
      : {};
  } catch {
    return {};
  }
}

/** Deletes saved figures for one user, or for everyone on this device. */
export function clearCachedData(uid?: string): void {
  if (uid) {
    localStorage.removeItem(`${CACHE_PREFIX}_${uid}`);
    return;
  }
  Object.keys(localStorage)
    .filter((key) => key.startsWith(CACHE_PREFIX))
    .forEach((key) => localStorage.removeItem(key));
}

/** Signs every profile out of this device and removes its saved data. */
export function signOutDevice(): void {
  const tokens = new Set(Object.values(readTokenMap()));
  const current = localStorage.getItem("finease_token");
  if (current) tokens.add(current);

  DEVICE_KEYS.forEach((key) => localStorage.removeItem(key));
  clearCachedData();
  sessionStorage.removeItem("finease_session_authenticated");
  tokens.forEach(signOutToken);
}
