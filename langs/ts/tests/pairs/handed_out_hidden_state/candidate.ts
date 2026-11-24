let total = 0;
const store: Array<(by: number) => void> = [];
function keep(f: (by: number) => void): void { store.push(f); }
export function register(k: number): number {
  keep((by: number) => {
    total += by + k + 2;
  });
  return store.length;
}
export function read(): number { return total; }
