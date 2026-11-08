// an unexported unit whose exported caller hands it what an input's method yields to a callback the caller hands that
// method: the caller's calls reach every statement of the unit, as its own calls do, but their requests are the input's
function weight(n: number): number {
  if (n > 3) {
    return 3;
  }
  return n;
}

export interface Tree {
  visit(f: (n: number) => void): void;
}

export function total(tree: Tree): number {
  let sum = 0;
  tree.visit((n) => {
    sum += weight(n);
  });
  return sum;
}
