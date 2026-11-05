// (lane w9cy, design/w9cy-environment-from-test-setup.md) a unit reading a global the package's test setup file defines
// (`globalThis.__MODE__ = 'strict'` in test/setup.ts, named by vitest's `setupFiles`): the sandbox loads the setup file
// before the module, as the runner does, so the unit reads the value the repository's tests read. Before, `__MODE__`
// was the world's fake `global:__MODE__`, never equal to 'strict', so both versions returned n: PASS-bounded, the
// change hidden; the new-unit path found no closed call to write a test from.
declare const __MODE__: string;
declare const __STEP__: number;

export function scaled(n: number): number {
  return __MODE__ === 'strict' ? n * __STEP__ + 1 : n;
}

export function step(): number {
  return __STEP__;
}
