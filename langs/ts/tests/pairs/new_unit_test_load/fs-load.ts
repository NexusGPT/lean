// (lane w9cq) the fs model answers settings.ts at load: a value no handle stub restates (the models' memo of the load) (w9cq walk read files)
import { settings } from './settings';

// a binding read from the file system at load: lean's fs model answered it, which no handle stub restates
export function capped(n: number): number {
  return Math.min(n, settings.max ?? 10);
}
