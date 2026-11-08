// A buffer writer widens the 16-bit lists a store hands it to 32 bits before it writes them. The list is the store's
// answer, untyped; only a list whose constructor is Uint16Array is widened, and the candidate widens it one short
export function widen(store: any, key: string): number[] {
  const entry = store.lookup(key);
  let list = entry.data;
  if (list.constructor === Uint16Array) {
    const out = new Uint32Array(list.length + 1);
    for (let i = 0; i < list.length; i++) out[i] = list[i];
    out[list.length] = 7;
    return Array.from(out);
  }
  return [];
}
