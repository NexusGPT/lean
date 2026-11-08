// (lane hs-load-closers-2, design/hs-load-closers-2-keys.md) units whose reach holds a key listing of a package value: the
// test stubs the package at load, and its handle lists no key, as lean's handle lists none
import { TOOL_LIST } from './tools';

// shape 1: the listing ran at the load of a module the unit's file imports (loadAsk: `keys module:tool-names.TOOL_NAMES`)
export function toolCount(extra: number): number {
  if (extra < 0) return -1;
  return TOOL_LIST.length + extra;
}

// shape 2: the listing runs at the load of a module the call imports dynamically (a case's trace: worldOf)
export async function lazyToolCount(extra: number): Promise<number> {
  if (extra < 0) return -1;
  const { LAZY_LIST } = await import('./lazy-tools');
  return LAZY_LIST.length + TOOL_LIST.length + extra;
}
