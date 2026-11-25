import { seed } from 'adapter';
import { accepts } from './gate';
export class Box {
  matches() { return accepts(seed); }
}
