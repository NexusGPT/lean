// A unit that hands out a function typed by a named type: the edit reorders a sum, the same value on every argument.
type Req = { id: string; weight: number };
export function makeScore(base: number) {
  return (req: Req) => base + req.weight;
}
