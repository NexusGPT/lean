export const DEFAULTS = { retries: 3, timeoutMs: 1000 };

export function retriesOf(o: { retries?: number }): number {
  return o.retries ?? DEFAULTS.retries;
}
