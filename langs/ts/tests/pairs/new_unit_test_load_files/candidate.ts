// (lane hs-load-files) the units of the load-files pair: each reads a module that read a file at load
import { KitError } from '@acme/kit';
import { LIMITS } from './limits';
import { KIT_MANIFEST_BYTES } from './kit-meta';

// shape 1: a constant set at load from a file of the project, carried into the outcome
export function limitOf(n: number): string {
  return `${LIMITS.name}:${Math.min(n, LIMITS.max)}`;
}

// shape 2: a package class read as a value, in a graph whose load read the package's installed manifest
export function kitFailure(error: { status: number }): boolean {
  return error instanceof KitError || error.status === 500;
}

export const manifestBytes = (): number => KIT_MANIFEST_BYTES;
