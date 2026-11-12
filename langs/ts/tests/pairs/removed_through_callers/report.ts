import { Store } from './store';

export function count(s: Store): number {
  return s.legacy();
}
