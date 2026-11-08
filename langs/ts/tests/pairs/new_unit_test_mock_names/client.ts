// (lane hs-load-closers-2) another module of the unit's graph: it binds another name of the package the unit's file imports
import { retry } from 'wire-kit';

export function again(x: number): unknown {
  return retry(`/ping/${x}`);
}
