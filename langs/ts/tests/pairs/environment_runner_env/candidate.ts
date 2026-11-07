// (lane w9eu) a unit that reads NODE_ENV: the runner sets it to `test` when nothing else does (vitest, jest), so the
// unit's `testing` branch is the one its test runs; before, the process fake drew the variable
export function mode(): string {
  return process.env.NODE_ENV === 'test' ? 'testing' : 'other';
}
