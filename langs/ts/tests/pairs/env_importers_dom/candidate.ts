// (lane hs-env-kind, design/hs-env-kind.md) a module of a package whose vitest config states no environment (vitest's
// default: node), loaded by two tests in other folders: browser/label.test.ts states the jsdom kind in its docblock,
// server/plain.test.ts declares nothing (node). Past its guard the unit reads the global `document`, a name only a
// browser kind holds: under node both sides throw the same ReferenceError and the changed return is never reached.
export function label(el: { id: string } | null): string {
  if (el === null) return 'none';
  const title = document.title;
  return title + '/' + el.id;
}

// the same text on both sides: whatever kind the module runs under, both sides must run under one kind
export function hasDocument(): boolean {
  return typeof document !== 'undefined';
}
