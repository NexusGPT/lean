// (lane m-merge-lean-weak-count, red first) render_weak_hidden: an entry under a key only a closure holds
const hidden = {};
// the map holds one entry, under a key the returned value does not reach: the sides differ only there
export function remember(n: number): WeakMap<object, number> {
  const m = new WeakMap<object, number>();
  m.set(hidden, n + 1);
  return m;
}
// near: the same entry with its key returned too: the rendering reaches it
export function rememberShown(n: number): { key: object; m: WeakMap<object, number> } {
  const key = {};
  const m = new WeakMap<object, number>();
  m.set(key, n + 1);
  return { key, m };
}
// a WeakSet: membership of a key only a closure holds
export function seenHidden(n: number): WeakSet<object> {
  const s = new WeakSet<object>();
  if (n > 1) s.add(hidden);
  return s;
}
// near: membership of a key the returned value holds
export function seenShown(n: number): { k: object; s: WeakSet<object> } {
  const k = { n };
  const s = new WeakSet<object>();
  if (n > 1) s.add(k);
  return { k, s };
}
