export async function observe(value: number): Promise<number> {
  const deadline = performance.now() + 6400;
  let delay = 100;
  while (performance.now() < deadline) {
    await new Promise<void>(resolve => setTimeout(resolve, delay));
    delay = Math.min(delay * 2, 1600);
  }
  return value + 1;
}
