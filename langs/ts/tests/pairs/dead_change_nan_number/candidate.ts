// a time's text for a transfer: a time that is no number has none
function wrap(ms: number): string {
  return Number.isNaN(ms) ? '' : new Date(ms).toISOString();
}
export function transfer(times: readonly number[], extra: unknown): unknown {
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(extra ?? {})) out[k] = (extra as any)[k];
  return { times: [...times].map(wrap), at: wrap(Math.floor(times.length / 2)), out };
}
export async function codec(): Promise<unknown> { return import('node:path'); }
