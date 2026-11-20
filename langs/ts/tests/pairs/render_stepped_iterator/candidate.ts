// (lane m-merge-lean-render-whole, red first) render_stepped_iterator: an iterator a drive returns, stepped by the drive
export function streamOf(n: number): () => AsyncGenerator<number> {
  return async function* () { yield n; yield n * 3; };
}
// refactor: the same yields, written another way
export function streamSame(n: number): () => AsyncGenerator<number> {
  return async function* () { yield n; yield 2 * n; };
}
// a sync generator: the same rule
export function countOf(n: number): () => Generator<number> {
  return function* () { yield n; yield n + 2; };
}
// past the bound: the sides differ at the tenth yield only, which neither the drive (4 steps) nor a program (6 commands) reads
export function longStream(n: number): () => AsyncGenerator<number> {
  return async function* () { for (let i = 0; i < 9; i++) yield i; yield n + 1; };
}
export function longCount(n: number): () => Generator<number> {
  return function* () { for (let i = 0; i < 9; i++) yield i; yield n + 1; };
}
