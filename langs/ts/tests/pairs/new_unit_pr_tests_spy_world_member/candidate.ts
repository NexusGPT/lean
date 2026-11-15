import type { Kit } from 'loader-kit';

export async function boot(kit: Kit): Promise<string> {
  const loaded = await kit.load();
  const label = String(loaded);
  return `got ${label}`;
}
