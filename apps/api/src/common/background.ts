interface VercelContext {
  waitUntil?: (work: Promise<unknown>) => void;
}

/**
 * Lets work finish after the answer was sent. `work` must handle its own
 * errors. Vercel stops a function once it has answered, so there the platform
 * is told to wait; if it cannot be told, the answer waits instead.
 */
export function runInBackground(work: Promise<void>): Promise<void> {
  if (!process.env.VERCEL) return Promise.resolve();
  const holder = (globalThis as Record<symbol, unknown>)[
    Symbol.for('@vercel/request-context')
  ] as { get?: () => VercelContext | undefined } | undefined;
  const context = holder?.get?.();
  if (!context?.waitUntil) return work;
  context.waitUntil(work);
  return Promise.resolve();
}
