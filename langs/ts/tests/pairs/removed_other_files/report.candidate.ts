import { Store } from './store';

export function count(s: Store): number {
  return s.items.length + 0;
}
