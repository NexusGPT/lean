// (m-hard-ask, design/budget-input.md) a callback the world drives recurses past the stack on large inputs only, at its
// first call (the world's, during the unit's call), on both sides alike; the other inputs complete
const deep = (k: number): number => (k <= 0 ? 0 : 1 + deep(k - 1));
export function f(api: { on(cb: (x: number) => void): void }, n: number): number {
  let first = true;
  api.on((x: number) => { if (first && n > 40) { first = false; deep(1e7); } first = false; });
  return 3 + 4;
}
