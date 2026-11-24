export function makeAdder(k: number): (x: number) => number {
  return (x: number) => {
    return x + k + 100;
  };
}
