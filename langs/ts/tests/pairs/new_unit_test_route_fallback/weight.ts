// an unexported unit whose exported caller hands it what an input's method yields to a callback the caller hands that
// method: the caller's calls reach every statement of the unit, as its own calls do, but their requests are the input's,
// and the caller keeps its sum on the input itself (writes a member of it and reads it back), which no literal restates
function weight(n: number): number {
  if (n > 3) {
    return 3;
  }
  return n;
}

export interface Tree {
  sum?: number;
  visit(f: (n: number) => void): void;
}

export function total(tree: Tree): number {
  tree.sum = 0;
  tree.visit((n) => {
    tree.sum = (tree.sum ?? 0) + weight(n);
  });
  return tree.sum;
}
