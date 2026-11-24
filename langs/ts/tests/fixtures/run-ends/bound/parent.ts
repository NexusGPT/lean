export function setup(size: number): number {
  let total = 0;
  for (let i = 0; i < 4000000000; i++) { total += i % 7; }
  return total + size + 1;
}
