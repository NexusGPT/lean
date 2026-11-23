const store: Array<(n: number) => number> = [];
function keep(f: (n: number) => number): void { store.push(f); }
export function register(k: number): number {
  keep((n: number) => {
    return n * k;
  });
  return store.length;
}
