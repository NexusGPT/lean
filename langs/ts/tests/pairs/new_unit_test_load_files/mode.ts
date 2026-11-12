// (lane hs-load-files) a load that reads the environment and a file of the project: the test sets the variable, then
// imports the unit in its first hook, where the module loads and reads the file as the runner reads it
import { LIMITS } from './limits';

const MODE = process.env.ACME_MODE ?? 'dev';

export function modeLimit(n: number): string {
  return `${MODE}:${Math.min(n, LIMITS.max)}`;
}
