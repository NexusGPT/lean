export async function setup(name: string): Promise<number> {
  const ready = new Promise<void>(() => {});
  await ready;
  return name.length + 1;
}
