const REGISTRY = new WeakMap<object, { count: number }>();
export function total(geo: object): number {
  const n = (REGISTRY.get(geo) as { count: number }).count;
  return n + n;
}
