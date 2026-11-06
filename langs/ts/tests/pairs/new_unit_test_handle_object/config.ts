// a unit that reads a value a package the checkout lacks (config-sdk: declared, not installed) answers by name alone:
// never iterated, indexed or measured, so the test restates it as an object of its members
import { loadConfig } from 'config-sdk';

export function mode(name: string): string {
  if (name.length === 0) throw new Error('no config');
  const cfg = loadConfig(name);
  if (!cfg.enabled) return 'off';
  return cfg.retries ? 'retry' : 'once';
}
