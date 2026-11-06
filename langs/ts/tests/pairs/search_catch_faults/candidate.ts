// A store's persist step: guards on what the store's methods answer (declared booleans), then the save inside a try
// whose catch drops what was written. Only a throw of the save call runs the handler: the store is a typed handle, so no
// world answer of its members is a move, and a draw that reaches the try faults there only by its seeded draw
export interface Store {
  open(): boolean;
  ready(): boolean;
  warm(): boolean;
  save(x: number): number;
  drop(x: number): void;
}

export function persist(store: Store, x: number): number {
  if (!store.open()) return -1;
  if (!store.ready()) return -2;
  if (!store.warm()) return -3;
  try {
    return store.save(x);
  } catch (err) {
    store.drop(x + 1);
    return 0;
  }
}
