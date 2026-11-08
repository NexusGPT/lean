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

// `typeof` of a platform object the environment holds: `'object'` on every input, no stop; its member then read at run
export function agentLength(n: number): string {
  if (typeof navigator === 'undefined') return 'none';
  return navigator.userAgent.length > n ? 'long' : 'short';
}

export function titleOr(fallback: string): string {
  return typeof document !== 'undefined' && document.title ? document.title : fallback;
}
