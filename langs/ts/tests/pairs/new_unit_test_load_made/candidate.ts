// (lane hs-load-closers-2, design/hs-load-closers-2-load-made.md) units that use a value the load made from a package (a
// module-level `new Store()`): the test stubs the package at load, its constructor answers the load a forward, and each case
// points the forward at the literal of the reads it made of the store
import { Store } from 'store-kit';
import { store } from './store';

// shape 1: a call of a member of the store the load built
export function current(n: number): number {
  if (n < 0) return -1;
  const v = store.get('k');
  return v === null || v === undefined ? 0 : n + 1;
}

// shape 2: the call builds a store of its own beside the load's: two objects, never the load's one
export function fresh(): boolean {
  return new Store() === store;
}
