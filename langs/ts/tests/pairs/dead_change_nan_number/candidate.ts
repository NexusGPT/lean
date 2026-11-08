// a Date's text for a transfer: an invalid Date has none
function wrap(value: unknown): unknown {
  if (value instanceof Date) return { iso: Number.isNaN(value.getTime()) ? '' : value.toISOString() };
  if (Array.isArray(value)) return value.map(wrap);
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(value)) out[k] = wrap((value as any)[k]);
    return out;
  }
  return value;
}
export function transfer(value: unknown): unknown { return wrap(value); }
export async function codec(): Promise<unknown> { return import('node:path'); }
