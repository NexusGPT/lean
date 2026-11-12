// (lane hs-load-files) counter-case: the outcome holds a project file's modification time, which the runner's tree
// answers itself (the checkout's clock)
import { STAMP } from './limits';

export function stampOf(): number {
  return STAMP.getTime();
}
