export async function observe(value: number): Promise<number> {
  const start = Date.now();
  while (Date.now() - start < 2400) {
    await new Promise<void>(resolve => setTimeout(resolve, 800));
  }
  return value + 1;
}
