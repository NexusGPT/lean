// (lane w9cs) a unit no parent holds whose module imports what the checkout lacks: a build's output (`./generated/version.js`,
// a file a build writes and the checkout does not hold), a package no manifest declares (`measure-kit`), and an asset
// (`./banner.svg`). Each is a value from the outside world: lean's loader answers it with a handle (world.mjs
// lackingKind), as the pair path always did, never a load failure.
import { BUILD_ID, stamp } from './generated/version.js';
import { measure } from 'measure-kit';
import banner from './banner.svg';

// a call of the generated module's function: a trap the run records, restated by a module stub
export function label(name: string): string {
  const n = name.trim();
  return n.length === 0 ? 'untitled' : `${n} (${stamp(n)})`;
}

// a value of the generated module held as a value: a world read with no trap (the reach names it, no test)
export function buildTag(prefix: string): string {
  return `${prefix}-${BUILD_ID}`;
}

// a call into the undeclared package
export function width(text: string): number {
  return text.length === 0 ? 0 : Math.max(1, Math.round(measure(text) ?? 0));
}

// the asset's import: a handle the unit hands on
export function bannerFor(title: string): { title: string; src: unknown } {
  return { title: title.toUpperCase(), src: banner };
}
