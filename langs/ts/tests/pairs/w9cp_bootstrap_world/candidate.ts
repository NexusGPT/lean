const { clampLevel, Symbol: KSymbol } = kernel;
const kOpen = KSymbol('kOpen'); // a second key, made first
const kTag = KSymbol('kTag');

export function level(n: number): number {
  return Math.min(Math.max(n, 0), 10) * 2;
}

// a stream the host hands over: lean's handle, every read of it the world's
export function tagOf(stream: Stream): number {
  return stream[kTag] ? 1 : 0;
}

export function isOpen(stream: Stream): boolean {
  return !!stream[kOpen];
}

interface Stream {
  readonly [key: symbol]: unknown;
  pipe(to: Stream): void;
}
