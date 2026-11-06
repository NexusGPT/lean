// (lane w9ep) a unit no parent holds whose module asks Node where a package is installed at load (`require.resolve`), a
// package the checkout does not install: answered as its import is, the place it is installed at
import { dirname, join } from 'path';

export const KIT_DIR = dirname(require.resolve('assist-kit'));

export function kitFile(name: string): string {
  return name.length === 0 ? 'none' : join('assets', name);
}
