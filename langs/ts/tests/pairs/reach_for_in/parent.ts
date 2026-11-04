// The keys a for-in reads (exec/forin.mjs, usage.mjs `keys`, lane w9bf). Each unit walks the keys of an object it is
// handed and tells them apart by what its body tests: `samples` by a suffix, then converts the keys of the value under
// it; `gold` by Object.keys and a compared literal, then rounds the value at that key; `attrs` by a pattern whose
// captured part it tests for a suffix (a key of the form `<type> <name>.timeSamples`); `extract` the same, after keys whose branches throw on most values (a `.replace` of a value that is no string), so the key's branch runs only with that key alone in the object. The candidate converts or rounds
// differently from the parent ('' is 0 to Number and NaN to parseFloat; trunc and ceil differ on a fraction), so the
// two differ only on a key the body selects.
const ATTR = /^(?:uniform\s+)?(\w+(?:\[\])?)\s+(.+)$/;
export function samples(data: any): number[] {
  const out: number[] = [];
  for (const key in data) {
    if (key === 'skip') continue;
    if (key.endsWith('.samples') && typeof data[key] === 'object') {
      for (const frameKey in data[key]) {
        const frame = parseFloat(frameKey);
        if (isNaN(frame)) continue;
        out.push(frame);
      }
    }
  }
  return out;
}
export function gold(table: Record<string, number>): number {
  let total = 0;
  for (const k of Object.keys(table)) {
    if (k === 'gold') total += Math.ceil(table[k]);
  }
  return total;
}
export function attrs(data: any): Record<string, number[]> {
  const out: Record<string, number[]> = {};
  for (const key in data) {
    const m = key.match(ATTR);
    if (!m) continue;
    const name = m[2];
    const raw = data[key];
    if (name.endsWith('.timeSamples') && typeof raw === 'object') {
      const times: number[] = [];
      for (const t in raw) { const f = parseFloat(t); if (!isNaN(f)) times.push(f); }
      out[name.slice(0, -12)] = times;
    }
  }
  return out;
}
export function extract(data: any, path: string, fields: any, specs: any): void {
  if (!data || typeof data !== 'object') return;
  for (const key in data) {
    if (key === 'payload') { fields.payload = data[key]; continue; }
    if (key.startsWith('rel ')) { specs[path + '.' + key.slice(4)] = { target: data[key].replace(/[<>]/g, '') }; continue; }
    const m = key.match(ATTR);
    if (!m) continue;
    const name = m[2], raw = data[key];
    if (name.endsWith('.connect')) { specs[path + '.' + name.slice(0, -8)].conn = String(raw).trim(); continue; }
    if (name.endsWith('.timeSamples') && typeof raw === 'object') {
      const times: number[] = [];
      for (const t in raw) { const f = parseFloat(t); if (isNaN(f)) continue; times.push(f); }
      specs[path + '.' + name.slice(0, -12)] = { times };
    }
  }
}
