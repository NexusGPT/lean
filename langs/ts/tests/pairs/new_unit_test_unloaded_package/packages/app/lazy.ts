// (lane hs-newcode-load) the unit imports a helper dynamically, which reads a package binding without a trap
import { log } from 'pkg-log';

export async function kindOf(v: unknown, name: string): Promise<string> {
  log(name);
  if (name.length === 0) return 'none';
  const h = await import('./helper');
  return h.isForm(v) ? `${name}: form` : `${name}: other`;
}
