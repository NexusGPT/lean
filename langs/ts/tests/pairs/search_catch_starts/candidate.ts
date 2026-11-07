// A store's persist step: on the draws whose mode is set, a long walk over a feed (an any handle, whose answers are the
// world's) and an early return; on the others a guard, then the save inside a try whose catch drops what was written and
// throws on. Only a throw of the save call runs the handler; the store is a typed handle
export interface Store {
  mode(): boolean;
  ok0(): boolean;
  save(x: number): number;
  drop(x: number): void;
}

export function persist(store: Store, feed: any, x: number): number {
  if (store.mode()) {
    for (let i = 0; i < 20; i++) feed.push(feed.next(i));
    return -1;
  }
  if (!store.ok0()) return -2;
  try {
    return store.save(x);
  } catch (err) {
    store.drop(x + 1);
    throw err;
  }
}
