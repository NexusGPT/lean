// (lane hs-own-location) a unit whose values are its own file's place: the URL it hands a builtin (`createRequire`), a
// path it joins from its folder and returns, and a message naming its folder; lean sees each under the copy it ran, the
// repository's runner under the checkout
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

export function pluginPath(name: string): string {
  const load = createRequire(import.meta.url);
  if (name.length === 0) throw new Error(`no plugin named under ${here}`);
  return typeof load === 'function' ? path.join(here, 'plugins', `${name}.js`) : path.join(here, '..', 'shared', `${name}.js`);
}
