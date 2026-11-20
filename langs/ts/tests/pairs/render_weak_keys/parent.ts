// (lane m-merge-lean-render-whole, red first) render_weak_keys: a WeakMap whose key the compared value holds too
export function tagged(n: number): { key: object; tags: WeakMap<object, number> } {
  const key = { n };
  const tags = new WeakMap<object, number>();
  tags.set(key, n * 2);
  return { key, tags };
}
// refactor: the same entry, its value written another way; the map is reached before its key
export function taggedSame(n: number): { cache: WeakMap<object, string>; owner: object } {
  const owner = { n };
  const cache = new WeakMap<object, string>();
  cache.set(owner, "v" + n);
  return { cache, owner };
}
