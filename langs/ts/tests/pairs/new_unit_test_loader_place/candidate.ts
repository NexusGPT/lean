// (lane hs-newcode-load) the unit holds a helper module's namespace, so its reach is every statement of the helper,
// whose load reads the loader's __filename (another file than the unit's own)
import * as tracer from './tracer';

export function label(on: boolean, prefix: string): string {
  const t = tracer;
  if (!on) return `${prefix}: off`;
  return `${prefix}: ${t.NAME}`;
}
