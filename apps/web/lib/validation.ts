/** Largest amount the API accepts. */
export const MAX_AMOUNT = 1e12;

/** Reads a typed amount. Returns null for blank, partial or oversized input. */
export function parseMoney(value: string | number | undefined): number | null {
  const text = String(value ?? "")
    .replace(/,/g, "")
    .trim();
  if (!text) return null;
  const amount = Number(text);
  return Number.isFinite(amount) && Math.abs(amount) <= MAX_AMOUNT
    ? amount
    : null;
}

/** The message to show for a failed request, whatever shape the error has. */
export function getErrorMessage(error: unknown, fallback: string): string {
  const message =
    error && typeof error === "object" && "message" in error
      ? error.message
      : undefined;
  return typeof message === "string" && message ? message : fallback;
}
