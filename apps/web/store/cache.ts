export const DEFAULT_CACHE_TTL_MS = 60_000;

/**
 * Determines whether an async fetch thunk should execute or reuse cached slice data.
 */
export function shouldFetchSlice(
  slice: { loading: boolean; lastFetched: number | null },
  force?: boolean,
  ttlMs: number = DEFAULT_CACHE_TTL_MS,
): boolean {
  if (slice.loading) return false;
  if (force) return true;
  if (slice.lastFetched && Date.now() - slice.lastFetched < ttlMs) {
    return false;
  }
  return true;
}
