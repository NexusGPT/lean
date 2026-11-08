// members of host objects typed a primitive, read while the unit runs
export function locale(fallback: string): string {
  const l = navigator.language;
  return l ? l.toLowerCase() : fallback;
}

export function online(n: number): number {
  return navigator.onLine ? n : 0;
}

// a member typed an object (`clipboard: Clipboard`), held as a value the unit branches on: no primitive to restate
export function canCopy(n: number): number {
  return navigator.clipboard ? n + 1 : n;
}
