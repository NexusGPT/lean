import { Store } from "./kit";
export function setup(name: string): number {
  const store = new Store();
  const row = store.find(name);
  const id = row!.id;
  return id + 2;
}
