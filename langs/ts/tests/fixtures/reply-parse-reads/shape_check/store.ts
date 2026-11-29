// a client that checks the parsed reply against a declared shape: a required text member, an optional record member
const SHAPE: Record<string, { kind: string; optional?: boolean }> = {
  revision: { kind: 'string' },
  slots: { kind: 'object', optional: true },
  dense: { kind: 'boolean', optional: true },
};

function conform(value: any): { revision: string; slots?: Record<string, number>; dense?: boolean } {
  if (!value || typeof value !== 'object') throw new Error('shape: not a record');
  const out: any = {};
  for (const key of Object.keys(SHAPE)) {
    const v = value[key];
    if (v === undefined) {
      if (!SHAPE[key].optional) throw new Error(`shape: ${key} required`);
      continue;
    }
    if (typeof v !== SHAPE[key].kind || v === null) throw new Error(`shape: ${key} expected ${SHAPE[key].kind}`);
    out[key] = v;
  }
  return out;
}

export async function loadGrid(base: string) {
  const res = await fetch(new URL('/v1/grid', base).toString());
  const text = await res.text();
  return conform(JSON.parse(text));
}
