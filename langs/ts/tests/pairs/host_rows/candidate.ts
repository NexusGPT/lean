// (lane m-hard-ask-world-holds) the host rows console and crypto (exec/world.mjs HOST_ROWS): a unit that writes to the
// console and one that reads the host's crypto
export function report(n: number): number {
  console.log('sum', n);
  return n;
}
export function token(): number {
  return crypto.randomUUID().length + 1;
}
export function stamp(): string {
  return console.constructor.name + ':' + typeof crypto.getRandomValues;
}
