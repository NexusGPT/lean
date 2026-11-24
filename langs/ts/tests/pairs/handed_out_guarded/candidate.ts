const store: Array<(n: number) => number> = [];
function keep(f: (n: number) => number): void { store.push(f); }
export function register(k: number): number {
  keep((n: number) => {
    if (typeof (n as unknown) === 'string') return n * k + 100;
    return 0;
  });
  return store.length;
}
