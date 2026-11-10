export const DEFAULTS = { retries: 4, timeoutMs: 1000 };

export function retriesOf(o: { retries?: number }): number {
  return o.retries ?? DEFAULTS.retries;
}
