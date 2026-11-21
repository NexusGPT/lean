// A generator lean steps, three ways. short yields three fixed values and ends; the candidate yields them by another
// loop: same, and done within the steps. differs yields the first n squares; the candidate yields twice each index:
// the steps differ within the bound. held hands a map's key iterator to a sink and returns a count; the candidate only
// binds the count to a local: the iterator is held, never stepped by lean. long yields twenty indices, by another loop
// on the candidate: every step read is equal, and it is not done at the bound
export function* short(): Generator<number, void, unknown> { yield 1; yield 2; yield 3; }
export function* differs(n: number): Generator<number, void, unknown> { for (let i = 1; i <= n; i++) yield i * i; }
export function held(m: Map<string, number>, sink: (it: Iterable<string>) => void): number {
  sink(m.keys());
  return m.size;
}
export function* long(): Generator<number, void, unknown> { for (let i = 0; i < 20; i++) yield i; }
