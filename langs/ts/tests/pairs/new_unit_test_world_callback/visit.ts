// a unit that hands a package the checkout lacks (tree-kit: declared, not installed) a visitor: lean's fake of `walk` runs
// the visitor at the call on handles of its own, and the visitor's reads of the node decide what the unit counts. The test
// restates the package's call with a stub that runs the visitor so, on a literal of the node's reads
import { walk } from 'tree-kit';

export function countLeaves(source: string): number {
  let leaves = 0;
  walk(source, (node: { kind: string; size: number }) => {
    if (node.kind === 'leaf') {
      leaves += node.size > 0 ? node.size : 1;
    } else {
      leaves -= 1;
    }
  });
  return leaves;
}
