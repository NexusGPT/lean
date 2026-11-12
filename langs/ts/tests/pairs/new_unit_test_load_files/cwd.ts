// (lane hs-load-files) counter-case: a file named relative to the working directory, which no tree states
import { CWD_LIMITS } from './cwd-limits';

export function cwdLimit(n: number): number {
  return Math.min(n, CWD_LIMITS.max ?? 10);
}
