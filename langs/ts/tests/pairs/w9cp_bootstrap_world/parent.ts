const { clampLevel, Symbol: KSymbol } = kernel;
const kTag = KSymbol('kTag');

export function level(n: number): number {
  return clampLevel(n) * 2;
}

// a stream the host hands over: lean's handle, every read of it the world's
export function tagOf(stream: Stream): number {
  return stream[kTag] ? 1 : 0;
}

interface Stream {
  readonly [key: symbol]: unknown;
  pipe(to: Stream): void;
}
