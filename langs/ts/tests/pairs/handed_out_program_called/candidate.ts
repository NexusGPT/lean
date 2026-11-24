const store: Array<(n: number) => number> = [];
function keep(f: (n: number) => number): void { store.push(f); }
export function register(k: number): number {
  keep((n: number) => {
    return n === 5 ? n * k + 100 : 0;
  });
  return store[0](1);
}
