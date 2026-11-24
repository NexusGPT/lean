let total = 0;
const store: Array<(by: number) => number> = [];
function keep(f: (by: number) => number): void { store.push(f); }
export function register(k: number): number {
  keep((by: number) => {
    total += by + k + 1; return total;
  });
  return store.length;
}
export function read(): number { return total; }
