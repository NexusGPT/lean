// (lane p-pr-tests, design/pr-quiet-faults.md) a unit of the program's own: the pull request's test sets its world up
// through a package the checkout lacks (service-registry: declared, not installed) before it calls the unit
export function total(items: number[]): number {
  let s = 0;
  for (const x of items) s += x;
  return s;
}
