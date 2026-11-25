export async function elapsed(value: number): Promise<number[]> {
  const start = Date.now();
  const high = performance.now();
  await new Promise<void>(resolve => setTimeout(resolve, 750));
  return [Date.now() - start, performance.now() - high, new Date().getTime(), (value)];
}
export function busy(value: number): number {
  while (true) { value ^= 1; }
  return value + 1;
}
export async function tooMany(value: number): Promise<number> {
  const start = Date.now();
  while (Date.now() - start < 1000000) {
    await new Promise<void>(resolve => setTimeout(resolve, 100));
  }
  return value + 1;
}
