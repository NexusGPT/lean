// the same unit where the package's node --test run selects only test/ (m-reach, node-import-form): the proposed test
// moves to test/ (design/test-placement.md) and imports '../src/scale.ts'
export function scale(n: number, by: number): number {
  if (by === 0) return n;
  return n * by;
}
