// (lane hs-env-kind, design/hs-env-kind.md) the module of env_importers_dom with no test that loads it: it keeps the
// config's kind (vitest's default, node), so past its guard both sides throw the same ReferenceError at `document`, as
// before the lane
export function label(el: { id: string } | null): string {
  if (el === null) return 'none';
  const title = document.title;
  return title + '/' + el.id;
}

// the same text on both sides: whatever kind the module runs under, both sides must run under one kind
export function hasDocument(): boolean {
  return typeof document !== 'undefined';
}
