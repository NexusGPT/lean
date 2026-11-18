// (lane m-world-restate) a module whose top level sets a `let` from the clock: a value of the world
let started = 0;
started = Date.now();
export function since(now: number): number {
  return now - started;
}
